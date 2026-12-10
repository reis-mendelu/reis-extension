import { useEffect, useLayoutEffect, useRef } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { MapEventsSection } from '../../../CampusMap/MapEventsSection';
import { EventDetailCard } from '../../../CampusMap/EventDetailCard';
import { EventStepper } from '../../../CampusMap/EventStepper';
import { useEventSteps } from '../../../CampusMap/useEventSteps';
import { useSheetDrag } from '../../primitives/useSheetDrag';
import { shouldDismiss } from '../../primitives/sheetDrag';
import { EVENT_SWIPE_SETTLE_MS, useEventSwipe } from './useEventSwipe';

/**
 * The phone's Akce panel: a tall sheet OVER the map, with the top of the map
 * still showing above it (Dominik, 9 December 2026: "a much bigger screen, but
 * still with an overlay, so you kind of see the big thing below it"). It
 * replaced a full-screen page that hid the map entirely (RE-002).
 *
 * Two contents, one panel:
 * - the list (the "Akce" button), soonest first;
 * - one event, from a row of the list or from the card over the map tapped
 *   open. It sits lower, so its pin shows in the strip of map above, and it
 *   swipes to the next event. Back returns where it came from: to the list,
 *   at the row it was opened from, or to the card (mapEventsBack).
 *
 * Closed by ×, by a tap on the map above it, or by dragging it down.
 */
export function MapEventsPanel() {
  const { t } = useTranslation();
  const listOpen = useAppStore((s) => s.mapEventsOpen);
  const expanded = useAppStore((s) => s.mapEventExpanded);
  const selection = useAppStore((s) => s.mapSelection);
  const event = selection?.kind === 'event' ? selection.event : null;
  const back = useAppStore((s) => s.mapEventsBack);
  const { neighbour, go } = useEventSteps();

  const close = () => {
    const s = useAppStore.getState();
    s.setMapEventsOpen(false);
    s.setMapEventExpanded(false);
    if (s.mapSelection?.kind === 'event') s.clearMapSelection();
  };

  // Anything else picked (a room from the event's venue line, a lesson sent
  // here from the timetable) is something to look at ON the map, so the panel
  // steps aside. And a card tapped open that has since been cleared elsewhere
  // must not open the next pin straight into the panel.
  useEffect(() => {
    const s = useAppStore.getState();
    if (selection && selection.kind !== 'event') s.setMapEventsOpen(false);
    if (selection?.kind !== 'event') s.setMapEventExpanded(false);
  }, [selection]);

  const panelRef = useRef<HTMLDivElement>(null);
  // The drag is the header's: the pointer is captured there, so its own
  // handlers see the move and the release (captured on the panel, they went
  // to an element with no handlers and the drag never ended).
  const headerRef = useRef<HTMLDivElement>(null);
  const setOffset = (px: number | null) => {
    const panel = panelRef.current;
    if (!panel) return;
    if (px === null) panel.style.removeProperty('transform');
    else panel.style.transform = `translateY(${px}px)`;
  };
  const { handlers: dragHandlers } = useSheetDrag({
    panelRef: headerRef,
    absorbs: (dy) => dy > 0,
    onMove: (dy) => setOffset(dy),
    onEnd: (dy, velocity) => {
      setOffset(null);
      if (shouldDismiss(dy, velocity)) close();
    },
    onCancel: () => setOffset(null),
  });

  const detailRef = useRef<HTMLDivElement>(null);
  const showingDetail = !!event && (listOpen || expanded);
  const swipe = useEventSwipe(
    detailRef,
    showingDetail ? event.id : null,
    (step) => !!neighbour(step),
    go
  );

  // The list keeps its place while an event is open over it: Back returns to
  // the row the student came from, not to the top (map walkthrough).
  const listRef = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  useLayoutEffect(() => {
    if (!showingDetail && listRef.current) listRef.current.scrollTop = listScroll.current;
  }, [showingDetail]);
  useLayoutEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [event?.id]);

  if (!listOpen && !(event && expanded)) return null;

  return (
    <div data-testid="map-events-panel" className="absolute inset-0 z-[1100]">
      <button
        type="button"
        tabIndex={-1}
        data-testid="map-events-scrim"
        aria-label={t('mobile.map.eventsClose')}
        onClick={close}
        className="absolute inset-0 cursor-default bg-black/20"
      />
      <div
        ref={panelRef}
        data-map-cover
        className={`absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-[20px] bg-base-200 shadow-drawer ${
          showingDetail ? 'top-[38%]' : 'top-[24%]'
        }`}
      >
        <div ref={headerRef} {...dragHandlers} className="flex-shrink-0 touch-none">
          <span className="mx-auto mb-1 mt-2 block h-1 w-9 rounded-full bg-base-300" />
          <div className="flex items-center gap-2 px-4 pb-2 pt-1">
            {showingDetail ? (
              <>
                <button
                  type="button"
                  onClick={back}
                  className="-ml-2 flex min-h-11 items-center gap-0.5 pr-2 text-[15px] font-semibold text-base-content"
                >
                  <ChevronLeft size={22} aria-hidden />
                  {listOpen ? t('mobile.map.tabEvents') : t('map.title')}
                  {listOpen && <span className="sr-only">{t('mobile.map.eventsBack')}</span>}
                </button>
                <span className="flex-1" />
              </>
            ) : (
              <h2 className="min-w-0 flex-1 truncate text-[22px] font-extrabold text-base-content">
                {t('mobile.map.tabEvents')}
              </h2>
            )}
            <button
              type="button"
              onClick={close}
              aria-label={t('mobile.map.eventsClose')}
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-base-content/10 text-base-content/80"
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <div
          ref={listRef}
          hidden={showingDetail}
          onScroll={(e) => (listScroll.current = e.currentTarget.scrollTop)}
          className="flex-1 overflow-y-auto pb-[calc(1.5rem_+_var(--safe-bottom,0px))]"
        >
          <MapEventsSection fill />
        </div>
        {showingDetail && (
          <div
            ref={detailRef}
            {...swipe.handlers}
            className="flex-1 touch-pan-y overflow-y-auto px-4 pb-[calc(1.5rem_+_var(--safe-bottom,0px))] pt-1"
          >
            <div
              style={{
                transform: `translateX(calc(${-swipe.slid} * 100% + ${swipe.dx}px))`,
                opacity: swipe.slid ? 0 : 1,
                transition: swipe.settling
                  ? `transform ${EVENT_SWIPE_SETTLE_MS}ms ease-out, opacity ${EVENT_SWIPE_SETTLE_MS}ms`
                  : 'none',
              }}
            >
              <EventDetailCard event={event} />
              <EventStepper className="mt-2" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
