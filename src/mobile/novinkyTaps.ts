import { useAppStore } from '../store/useAppStore';
import { NOVINKY_KIND } from './novinkyPost';
import { openExternal } from './openExternal';
import { eventDirectLink } from '../components/CampusMap/eventLinks';
import { resolveSociety } from '../utils/societies/resolveSociety';
import { DEADLINE_REMINDER_KIND } from '../utils/deadlineReminders';
import { trackFeatureSignal } from '../api/featureUsage';

/** 5.7.x posted "Nové body" under this kind; one may still be in the tray. */
const LEGACY_POINTS_KIND = 'zaznamnik-new-points';

function openSubject(courseCode: string): void {
  const store = useAppStore.getState();
  const s = store.subjects?.data?.[courseCode];
  store.setMobileTab('subjects');
  store.pushSheet({
    kind: 'subjectDrawer',
    courseCode,
    courseName: (store.language === 'en' ? s?.nameEn : s?.nameCs) || s?.displayName || courseCode,
    courseId: s?.subjectId,
    initialTab: 'zaznamnik',
  });
}

/**
 * One society event's notification opens its card, as tapping its row in
 * Novinky does (useOpenNotification): the map feed first if it has not loaded,
 * the event's own link when the card would add nothing to it, and Novinky when
 * the event is gone since it was posted. Not counted as a click: the count is
 * of taps in the app.
 */
async function openEvent(id: string): Promise<void> {
  const first = useAppStore.getState();
  if (!first.mapEventsLoaded) await first.loadMapEvents();
  const store = useAppStore.getState();
  const event = store.mapEvents.find((e) => e.id === id);
  if (!event) {
    store.pushSheet({ kind: 'notifications' });
    return;
  }
  const direct = eventDirectLink(event, resolveSociety(store.societies, event.societyId));
  if (direct) {
    void openExternal(direct.href);
    return;
  }
  // An event opened on the map from its notification (spec 2026-12-10).
  void trackFeatureSignal('map_from_event');
  void trackFeatureSignal('map_event_opened');
  store.focusEventById(id, { fly: true });
  store.setMobileTab('map');
}

/**
 * A tap opens what tapping the row in Novinky opens: Zkoušky for new terms, the
 * subject's Záznamník for points or a box in one subject, one event's card,
 * Novinky otherwise. Other features' taps are ignored.
 */
export function openNovinkyFromNotification(extra: unknown): Promise<void> | void {
  const e = extra as
    { kind?: unknown; group?: unknown; courseCode?: unknown; eventId?: unknown } | null | undefined;
  const store = useAppStore.getState();
  if (e?.kind === LEGACY_POINTS_KIND) {
    if (typeof e.courseCode === 'string') openSubject(e.courseCode);
    else store.pushSheet({ kind: 'notifications' });
    return;
  }
  if (e?.kind !== NOVINKY_KIND) return;
  if (e.group === 'terms') {
    store.setMobileTab('exams');
    return;
  }
  if ((e.group === 'points' || e.group === 'boxes') && typeof e.courseCode === 'string') {
    openSubject(e.courseCode);
    return;
  }
  if (e.group === 'societies' && typeof e.eventId === 'string') return openEvent(e.eventId);
  store.pushSheet({ kind: 'notifications' });
}

/**
 * A tap on a scheduled reminder: Zkoušky for your exam or a closing
 * registration, the subject's Záznamník for a box (where it is listed).
 */
export function openDeadlineFromNotification(extra: unknown): void {
  const e = extra as { kind?: unknown; group?: unknown; courseCode?: unknown } | null | undefined;
  if (e?.kind !== DEADLINE_REMINDER_KIND) return;
  if (e.group === 'box' && typeof e.courseCode === 'string') {
    openSubject(e.courseCode);
    return;
  }
  useAppStore.getState().setMobileTab('exams');
}
