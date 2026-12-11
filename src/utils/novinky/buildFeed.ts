// Straight from the implementation files, not the barrel beside them (Iron Rule).
import { dropPastEvents, dropBeyondNovinkyWindow } from '../../services/spolky/spolkyService';
import type { SpolekNotification } from '../../services/spolky/types';
import type { AppState } from '../../store/types';
import { localTodayIso } from '../../components/CampusMap/eventWindow';
import { isReisOwn, type Viewer } from '../eventAudience';
import { inNovinky, societyPrefFor, type SocietyPrefs } from '../societyPrefs';
import { viewerOf } from '../../hooks/useViewer';
import { isNoticeRows, pragueMinuteIso } from '../isNoticeRows';
import { dropDuplicatePosts } from '../sameOccasion';

/** reIS's own rows are for everyone, exchange students included. */
const isReisRow = (n: SpolekNotification) => isReisOwn(n.associationId);

/**
 * Is this society row the student's, by audience or by their own choice
 * (RE-010)? Asked of today's rows here, and of remembered ones by Novinky's
 * history, so hiding a society takes its old rows with it.
 */
export const inStudentsNovinky = (
  n: SpolekNotification,
  { societies, viewer, societyPrefs }: Pick<FeedInputs, 'societies' | 'viewer' | 'societyPrefs'>
): boolean =>
  isReisRow(n) ||
  inNovinky(
    societyPrefFor(
      { societyId: n.associationId ?? '', subscribersOnly: n.subscribersOnly },
      societies,
      viewer,
      societyPrefs
    )
  );

/** What Novinky's society and MENDELU rows are built from. */
export interface FeedInputs {
  allNotifications: AppState['notifications']['data'];
  societies: AppState['societies'];
  viewer: Viewer;
  /** The student's per-society choices: "Jen kalendář" and "Skryto" keep a society out (RE-010). */
  societyPrefs: SocietyPrefs;
  todayIso: string;
  nowMinute: string;
  isNotices: AppState['isNotices'];
  isNoticeMutes: AppState['isNoticeMutes'];
  language: AppState['language'];
}

/** The same inputs, read from a store snapshot: for code outside React (src/mobile). */
export const feedInputsOf = (s: AppState): FeedInputs => ({
  allNotifications: s.notifications.data,
  societies: s.societies,
  viewer: viewerOf(s),
  societyPrefs: s.societyPrefs,
  todayIso: localTodayIso(s.now),
  nowMinute: pragueMinuteIso(s.now),
  isNotices: s.isNotices,
  isNoticeMutes: s.isNoticeMutes,
  language: s.language,
});

/**
 * Novinky's society and MENDELU rows, on both trees, and the phone's system
 * notifications for them (src/mobile/novinkyNotifications): one list.
 *
 * Three questions: is this event's society one of the student's, by audience
 * or by their own choice (utils/societyPrefs, RE-010), has the event already happened, and is it within the
 * Novinky week? The list can come from `notifications_cache` in IndexedDB,
 * which is never re-examined, so without the second question a past event
 * stays in the feed. The week also holds back what the console lists as
 * "Naplánované" further out.
 */
export function buildFeed({
  allNotifications,
  societies,
  viewer,
  societyPrefs,
  todayIso,
  nowMinute,
  isNotices,
  isNoticeMutes,
  language,
}: FeedInputs): SpolekNotification[] {
  // One row per occasion: two societies posting the same event is one row.
  return dropDuplicatePosts(
    dropBeyondNovinkyWindow(
      dropPastEvents(
        [
          // The student's own IS notices lead, under MENDELU. They skip the
          // audience rule: IS already decided they are for this student.
          ...isNoticeRows(isNotices[language] ?? [], isNoticeMutes, todayIso, nowMinute),
          ...allNotifications.filter((n) =>
            inStudentsNovinky(n, { societies, viewer, societyPrefs })
          ),
        ],
        todayIso
      ),
      todayIso
    )
  );
}
