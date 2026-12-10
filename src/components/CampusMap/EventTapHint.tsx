import { useTranslation } from '../../hooks/useTranslation';
import { HintBubble } from '../hints/HintBubble';

/** Beside the tag on its line; above it when both sides would hide another day's. */
const SIDES = ['right', 'left', 'above'] as const;

/**
 * RE-009's first one-time hint: "Klepni a uvidíš akci" beside the tag
 * (DayEventChip, `data-event-hint-anchor`) of the week's first day with
 * events, on both trees.
 *
 * Never under the tag: there it covered the name of the 8:00 lesson on every
 * width. Never over another day's tag either: at 320px, to the right of
 * Tuesday's it hid Thursday's event (Elijah's reviews of #853). So it avoids
 * every tag, and where neither side is free it goes above the tag, over the
 * day names. 24px tall, so beside the tag it stays on the tag's line.
 */
export function EventTapHint({
  anchorIso,
  pointer,
  onDismiss,
}: {
  anchorIso: string;
  /** A tap on the phone, a click in the extension. */
  pointer: 'tap' | 'click';
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  return (
    <HintBubble
      anchors={[`[data-event-hint-anchor="${anchorIso}"]`]}
      avoid="[data-event-hint-anchor]"
      sides={SIDES}
      label={t(
        pointer === 'tap' ? 'mobile.calendar.eventTapHint' : 'mobile.calendar.eventTapHintClick'
      )}
      testId="event-tap-hint"
      onDismiss={onDismiss}
    />
  );
}
