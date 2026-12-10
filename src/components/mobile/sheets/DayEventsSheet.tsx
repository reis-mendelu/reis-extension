import { useEffect, useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../hooks/useVisibleMapEvents';
import { DayEventsBody } from '../../CampusMap/DayEventsBody';
import { eventsOnDay, dayEventsTitle } from '../../../utils/dayEvents';
import { trackFeatureSignal } from '../../../api/featureUsage';

/**
 * One calendar day's society events (RE-006), opened from the Den strip or a
 * day's emoji in Týden: the list (emoji, title, time, place), or one event's
 * card. A bottom sheet over the calendar, on purpose: opening the map instead
 * would lose the week the student was reading. Dragged down, it closes.
 *
 * Opened on one event (the strip's title), it shows that card at once; the
 * back chevron then leads to the day's list when the day has more than one.
 */
export function DayEventsSheet({
  sheet,
  onClose,
}: {
  sheet: { dayIso: string; eventId?: string };
  onClose: () => void;
}) {
  const { t, language } = useTranslation();
  const events = eventsOnDay(useVisibleMapEvents(), sheet.dayIso);
  const [openId, setOpenId] = useState<string | null>(sheet.eventId ?? null);
  const open = openId ? events.find((e) => e.id === openId) : undefined;
  const setMobileTab = useAppStore((s) => s.setMobileTab);
  // Hiding the society of the day's only event (its card's ⋯, RE-010) leaves
  // nothing to show; the toast's Zpět still brings it back.
  const empty = events.length === 0;
  useEffect(() => {
    if (empty) onClose();
  }, [empty, onClose]);
  // A campus venue on the card: leave the calendar for the map, as a lesson's
  // pin does (useShowLessonOnMap).
  const showMap = () => {
    // An event brought up on the map from the calendar (spec 2026-12-10). The
    // session latch keeps a tap that reaches two sites one count.
    void trackFeatureSignal('map_from_event');
    void trackFeatureSignal('map_event_opened');
    onClose();
    setMobileTab('map');
  };

  return (
    <Sheet size="content" onClose={onClose}>
      <SheetHeader
        title={dayEventsTitle(sheet.dayIso, language, t)}
        onClose={onClose}
        onBack={open && events.length > 1 ? () => setOpenId(null) : undefined}
      />
      <div data-testid="day-events-sheet" className="overflow-y-auto pb-4">
        <DayEventsBody
          events={events}
          dayIso={sheet.dayIso}
          open={open}
          onOpen={setOpenId}
          onShowMap={showMap}
        />
      </div>
    </Sheet>
  );
}
