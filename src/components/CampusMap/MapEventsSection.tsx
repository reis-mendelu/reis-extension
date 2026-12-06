import { CalendarOff, ChevronDown, ChevronRight } from 'lucide-react';
import { useVisibleMapEvents } from '../../hooks/useVisibleMapEvents';
import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import { dayGroups, sortByDate, weekSections } from './eventHelpers';
import { EventRow } from './EventRow';
import { NextEventCard } from './NextEventCard';
import {
  formatDayHeading,
  formatEventClock,
  formatEventCountdown,
  formatEventWhen,
  isRunning,
} from './eventWhen';
import { eventDirectLink } from './eventLinks';
import { resolveSociety } from '../../utils/societies/resolveSociety';
import { trackMapEventView } from '../../api/featureUsage';
import type { MapEvent } from '../../types/events';

// The events tab body shared by the desktop MapSidePanel and the mobile map
// sheet's Akce tab: the upcoming events grouped into This week / Next week /
// Later, soonest first, with Later collapsed by default (it holds the rest of
// the semester). Rows open the bottom-left detail card on desktop (off-campus
// rows open it too but don't move the map) — unless the card would add nothing
// to the row, and then the row is its link (eventDirectLink).
//
// No society filter. The chips left the phone first — nine of them above a list
// that is usually two or three events long — and the desktop row was the same
// control with more room rather than a better one. What made them worth
// deleting instead of hiding is that `eventFilter` PERSISTED in the shared
// store: a choice made on one surface went on narrowing another that had no
// control to clear it, which twice shipped as pins and rows disagreeing about
// what was on the map. A list two or three events long does not need a filter;
// it needs to be read.
//
// RE-002 (mockup m3): the soonest event leads as a big "Nejbližší" card
// (NextEventCard) and is not repeated below it. Inside each window the rest
// are grouped by day, a heading with its countdown ("ÚTERÝ 8. 12.  za 3 dny"),
// and each row starts with its time.
export function MapEventsSection({ fill = false }: { fill?: boolean } = {}) {
  // This panel only ever renders on the student map — the admin console has its
  // own list — so the public feed is the only source, filtered to what this
  // student should be shown (a society can mark an event for its followers).
  const events = useVisibleMapEvents();
  const selection = useAppStore((s) => s.mapSelection);
  const focusEvent = useAppStore((s) => s.focusEventById);
  const laterExpanded = useAppStore((s) => s.mapLaterExpanded);
  const societies = useAppStore((s) => s.societies);
  const toggleLater = useAppStore((s) => s.toggleMapLater);
  const { t, language } = useTranslation();
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';

  const now = new Date();
  const [next, ...rest] = sortByDate(events);
  const sections = weekSections(rest, now);
  const selectedId = selection?.kind === 'event' ? selection.event.id : null;
  const directOf = (e: MapEvent) => eventDirectLink(e, resolveSociety(societies, e.societyId));
  const open = (e: MapEvent, direct: boolean) => {
    // A direct row opens nothing on the map: not a view.
    if (direct) return;
    // This panel is the student map's own list on both surfaces (desktop
    // MapSidePanel, mobile Akce tab), so a row opened here is a map view
    // exactly like a pin.
    void trackMapEventView(e.id);
    focusEvent(e.id, { fly: true });
  };
  const nextHref = next ? directOf(next)?.href : undefined;

  return (
    // `fill`: the phone's full-screen page (MapEventsScreen) scrolls itself.
    <div className={`flex flex-col ${fill ? '' : 'max-h-[60vh]'}`}>
      <div className="overflow-y-auto">
        {!next ? (
          <div className="flex flex-col items-center gap-1 px-4 py-8 text-center text-base-content/60">
            <CalendarOff size={28} className="opacity-40" />
            <p className="text-sm">{t('map.noEvents')}</p>
          </div>
        ) : (
          <>
            <NextEventCard
              event={next}
              selected={next.id === selectedId}
              href={nextHref}
              onOpen={() => open(next, !!nextHref)}
            />
            {sections.map((s) => (
              <div key={s.key}>
                {s.key === 'later' ? (
                  <button
                    type="button"
                    onClick={toggleLater}
                    aria-expanded={laterExpanded}
                    className="flex w-full items-center gap-1 border-l-2 border-transparent px-3 pb-1 pt-2 text-left text-[11px] font-bold uppercase tracking-wide text-base-content/60"
                  >
                    {laterExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    {t('map.later')} ({s.events.length})
                  </button>
                ) : (
                  <div className="border-l-2 border-transparent px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-base-content/60">
                    {t(`map.${s.key}`)}
                  </div>
                )}
                {(s.key !== 'later' || laterExpanded) &&
                  dayGroups(s.events, now).map((g) => {
                    const countdown = formatEventCountdown(
                      { date: g.day, endDate: null, time: null },
                      t,
                      now
                    );
                    return (
                      <div key={g.day}>
                        <div className="flex items-baseline justify-between gap-2 px-3 pb-0.5 pt-2 text-[11px] font-semibold">
                          <span className="uppercase tracking-wide text-base-content/70">
                            {formatDayHeading(g.day, locale)}
                          </span>
                          {countdown && (
                            <span className="text-[var(--tone-primary)]">{countdown}</span>
                          )}
                        </div>
                        {g.events.map((e) => {
                          const href = directOf(e)?.href;
                          return (
                            <EventRow
                              key={e.id}
                              event={e}
                              locale={locale}
                              t={t}
                              selected={e.id === selectedId}
                              href={href}
                              lead={formatEventClock(e, now) ?? ''}
                              // The day is the heading; a trip adds its span
                              // ("Po 7. 12. – Ne 13. 12.", as on the card and
                              // in the detail) or "Probíhá · do …".
                              subline={
                                isRunning(e, now) || (e.endDate && e.endDate > e.date)
                                  ? formatEventWhen({ ...e, time: null }, locale, t, now)
                                  : null
                              }
                              onClick={() => open(e, !!href)}
                            />
                          );
                        })}
                      </div>
                    );
                  })}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
