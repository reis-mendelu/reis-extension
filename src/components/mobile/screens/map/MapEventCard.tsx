import { useRef, type MouseEvent } from 'react';
import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { EventDetailCard } from '../../../CampusMap/EventDetailCard';
import { useEventSteps } from '../../../CampusMap/useEventSteps';
import { EVENT_SWIPE_SETTLE_MS, useEventSwipe } from './useEventSwipe';
import type { MapEvent } from '../../../../types/events';

/** One place in the strip, as a share of the track: a card is 48px narrower
 *  than the track and 10px from the next, so 38px of the next one shows. The
 *  track carries no padding of its own, so 100% here and the cards' 100% are
 *  the same width. */
const PLACE = '(100% - 38px)';

/**
 * An event picked on the phone's map (a pin, Novinky, the calendar): a card
 * over the bottom of the map, never a page in front of it (Dominik, 9 December
 * 2026: "the map should still be kind of below it"). The map behind it moves
 * to each event; a tap on the map closes it (drawCampusOverview), as does
 * Back.
 *
 * It swipes sideways to the next event, and the next card's edge shows so
 * the swipe is visible before anyone tries it. A tap on the card (not on its
 * buttons) opens the whole event, poster included, in the Akce panel; Back
 * from there returns here.
 */
export function MapEventCard() {
  const { t } = useTranslation();
  const event = useAppStore((s) =>
    s.mapSelection?.kind === 'event' ? s.mapSelection.event : null
  );
  const inPanel = useAppStore((s) => s.mapEventsOpen || s.mapEventExpanded);
  const setExpanded = useAppStore((s) => s.setMapEventExpanded);
  const { index, total, neighbour, go } = useEventSteps();
  const stripRef = useRef<HTMLDivElement>(null);
  const { dx, slid, settling, handlers } = useEventSwipe(
    stripRef,
    event && !inPanel ? event.id : null,
    (step) => !!neighbour(step),
    go
  );
  if (!event || inPanel) return null;
  const moving = dx !== 0 || slid !== 0;

  const expand = (e: MouseEvent) => {
    // The card's own controls (Do kalendáře, Více, the ⋯ menu) do their job.
    if ((e.target as HTMLElement).closest('a, button, [role="menu"]')) return;
    setExpanded(true);
  };
  const slot = (ev: MapEvent | null, key: string) => (
    <div key={key} className="w-[calc(100%_-_48px)] flex-none">
      {ev && (
        <div
          onClick={ev.id === event.id ? expand : undefined}
          className="overflow-hidden rounded-2xl shadow-drawer"
        >
          <EventDetailCard event={ev} compact />
        </div>
      )}
    </div>
  );

  return (
    <div
      data-testid="map-event-card"
      data-map-cover
      className="pointer-events-none absolute inset-x-0 bottom-[calc(80px_+_var(--safe-bottom,0px))] z-[1000]"
    >
      {total > 1 && index >= 0 && (
        <div className="-mb-1 ml-4 inline-block rounded-full bg-neutral/85 px-2.5 py-1 text-xs font-semibold text-neutral-content">
          {t('mobile.map.eventSwipe', { n: index + 1, total })}
        </div>
      )}
      <div
        ref={stripRef}
        {...handlers}
        className="pointer-events-auto touch-pan-y overflow-hidden py-3 pl-4"
      >
        <div
          className="flex gap-[10px]"
          style={{
            transform: moving ? `translateX(calc(${-(1 + slid)} * ${PLACE} + ${dx}px))` : undefined,
            transition: settling ? `transform ${EVENT_SWIPE_SETTLE_MS}ms ease-out` : 'none',
          }}
        >
          {moving && slot(neighbour(-1), 'prev')}
          {slot(event, event.id)}
          {moving
            ? slot(neighbour(1), 'next')
            : neighbour(1) && (
                // At rest only the next card's edge, inside the screen: the
                // whole card is drawn only while a finger is moving the strip.
                <div
                  aria-hidden="true"
                  className="w-[38px] flex-none rounded-l-2xl border border-r-0 border-base-300 bg-base-100 shadow-drawer"
                />
              )}
        </div>
      </div>
      <button type="button" onClick={() => setExpanded(true)} className="sr-only">
        {t('mobile.map.eventOpenFull')}
      </button>
    </div>
  );
}
