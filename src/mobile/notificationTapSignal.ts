import type { FeatureSignal } from '../api/featureUsage';
import { NOVINKY_KIND } from './novinkyPost';
import { EXAM_OPENING_KIND } from '../utils/examOpeningReminders';
import { DEADLINE_REMINDER_KIND } from '../utils/deadlineReminders';

/** 5.7.x posted "Nové body" under this kind (novinkyTaps.ts); one may still be in the tray. */
const LEGACY_POINTS_KIND = 'zaznamnik-new-points';

/**
 * Which counter a tap on one of reIS's notifications is (spec 2026-12-10): the
 * KIND only, never which exam, subject, event or text. A kind reIS does not
 * post is not counted.
 *
 * - `exam`: "Za chvíli se otvírá zkouška" and the reminder of your own exam
 *   (a deadline reminder of group `exam`): both are about an exam.
 * - `deadline`: a closing registration and a box (the spec's "box,
 *   registration").
 * - `novinky`: a Novinky row as a notification, and the legacy points one,
 *   which Novinky replaced.
 */
export function notificationTapSignal(extra: unknown): FeatureSignal | null {
  const e = extra as { kind?: unknown; group?: unknown } | null | undefined;
  if (e?.kind === EXAM_OPENING_KIND) return 'notification_tapped_exam';
  if (e?.kind === DEADLINE_REMINDER_KIND)
    return e.group === 'exam' ? 'notification_tapped_exam' : 'notification_tapped_deadline';
  if (e?.kind === NOVINKY_KIND || e?.kind === LEGACY_POINTS_KIND)
    return 'notification_tapped_novinky';
  return null;
}
