import { useEffect } from 'react';
import { CalendarDays, ChevronLeft, X } from 'lucide-react';
import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../../hooks/useVisibleMapEvents';
import { weekSections } from '../../../CampusMap/eventHelpers';
import { MapEventsSection } from '../../../CampusMap/MapEventsSection';
import { EventDetailCard } from '../../../CampusMap/EventDetailCard';

/**
 * The phone's events: a button over the map and a full-screen page behind it
 * (RE-002, Elijah, 6 December 2026).
 *
 * They used to live in the map's bottom sheet, which had to be dragged up over
 * the map and back, with the floating BottomNav over its first rows. A poster
 * (RE-007) made it worse: a card that tall in a sheet is a fight. On a phone
 * the map and the list cannot usefully share 390 points, so they take turns:
 * the map owns the screen, "Akce" opens the overview (mockup m3: the
 * Nejbližší card, then the days), a row opens the event's own page (m2/m7),
 * and Back returns to the overview.
 *
 * Phone only. The iPad rail and the extension's side panel keep the list next
 * to the map, where there is room for both (guard: phoneEventsAreFullScreen).
 */

/** "Akce" with how many are on in the next 7 days, where the iPad's pill sits. */
export function MapEventsButton() {
  const { t } = useTranslation();
  const events = useVisibleMapEvents();
  const open = useAppStore((s) => s.setMapEventsOpen);
  const count = weekSections(events).find((s) => s.key === 'thisWeek')?.events.length ?? 0;
  return (
    <button
      type="button"
      data-testid="map-events-button"
      onClick={() => open(true)}
      aria-label={t('mobile.map.eventsOpen', { count })}
      className="absolute right-4 top-[calc(5rem_+_var(--safe-top,0px))] z-[1000] flex h-11 items-center gap-2 rounded-2xl border border-base-content/10 bg-base-100 pl-2.5 pr-3.5 text-[14px] font-bold text-base-content shadow-drawer"
    >
      <CalendarDays size={18} className="text-[var(--tone-primary)]" aria-hidden />
      {t('mobile.map.tabEvents')}
      {count > 0 && (
        <span
          aria-hidden
          className="badge badge-primary badge-sm absolute -right-2 -top-2 min-w-5 border-2 border-base-100 font-extrabold"
        >
          {count}
        </span>
      )}
    </button>
  );
}

/**
 * The page itself: shown while the overview is open, or whenever an event is
 * selected (a row here, a pin on the map, a Novinky or calendar tap).
 */
export function MapEventsScreen() {
  const { t } = useTranslation();
  const isOpen = useAppStore((s) => s.mapEventsOpen);
  const setOpen = useAppStore((s) => s.setMapEventsOpen);
  const selection = useAppStore((s) => s.mapSelection);
  const clearSelection = useAppStore((s) => s.clearMapSelection);
  const event = selection?.kind === 'event' ? selection.event : null;
  // Anything else picked (a room from the event's venue line, a lesson sent
  // here from the timetable) is something to look at ON the map, so the page
  // steps aside. Keyed on the selection changing, so opening the overview with
  // a pin's card already up does not shut it again.
  useEffect(() => {
    if (selection && selection.kind !== 'event') setOpen(false);
  }, [selection, setOpen]);
  if (!isOpen && !event) return null;

  const back = () => {
    // An event reached from the map or Novinky still returns to the overview:
    // the page has one way back, and it always leads to the same place.
    clearSelection();
    setOpen(true);
  };

  return (
    <div
      data-testid="map-events-screen"
      className="absolute inset-0 z-[1100] flex flex-col bg-base-200 pt-[var(--safe-top,0px)]"
    >
      <div className="flex flex-shrink-0 items-center gap-2 px-4 pb-2 pt-3">
        {event ? (
          <button
            type="button"
            onClick={back}
            className="-ml-2 flex min-h-11 items-center gap-0.5 pr-2 text-[15px] font-semibold text-base-content"
          >
            <ChevronLeft size={22} aria-hidden />
            {t('mobile.map.tabEvents')}
            <span className="sr-only">{t('mobile.map.eventsBack')}</span>
          </button>
        ) : (
          <>
            <h2 className="min-w-0 flex-1 truncate text-[22px] font-extrabold text-base-content">
              {t('mobile.map.tabEvents')}
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('mobile.map.eventsClose')}
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-base-content/10 text-base-content/80"
            >
              <X size={20} />
            </button>
          </>
        )}
      </div>
      {/* No BottomNav over this page (usePhoneEventsPage): it hid "Do
          kalendáře" and "Více informací" at the foot of an event. The page
          pads only for the gesture bar. */}
      <div className="flex-1 overflow-y-auto pb-[calc(1.5rem_+_var(--safe-bottom,0px))]">
        {event ? (
          <div className="px-4 pt-1">
            <EventDetailCard event={event} />
          </div>
        ) : (
          <MapEventsSection fill />
        )}
      </div>
    </div>
  );
}
