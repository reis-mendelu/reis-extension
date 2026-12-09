import { useTranslation } from '../../hooks/useTranslation';
import { HintBubble } from './HintBubble';

/** Under the lesson first: its name is at its top, and the bubble must not cover it. */
const SIDES = ['below', 'above', 'right', 'left'] as const;

/**
 * RE-009's second one-time hint (variant A, Elijah 8 Dec): "Klepni na hodinu
 * a uvidíš detail předmětu" at one lesson of the week, on the phone's Týden
 * and in the extension's week, where it replaces the old pulsing dot
 * (CalendarHint) that said the same on hover only.
 *
 * It hangs from the grid and points at a block marked `data-lesson-block`,
 * the first of `anchorKeys` with free space under, over or beside it, and it
 * avoids every block: it never covers a lesson's name. Any lesson of the
 * week will do; the first is the one running or next (hintLessons). At 320px
 * the 8:00 lesson often has another right under it.
 */
export function LessonTapHint({
  anchorKeys,
  pointer,
  onDismiss,
}: {
  anchorKeys: readonly string[];
  /** A tap on the phone, a click in the extension. */
  pointer: 'tap' | 'click';
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  return (
    <HintBubble
      anchors={anchorKeys.map((k) => `[data-lesson-block="${k}"]`)}
      avoid="[data-lesson-block]"
      sides={SIDES}
      label={t(
        pointer === 'tap' ? 'mobile.calendar.lessonTapHint' : 'mobile.calendar.lessonTapHintClick'
      )}
      testId="lesson-tap-hint"
      wrap
      onDismiss={onDismiss}
    />
  );
}
