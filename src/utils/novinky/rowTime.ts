import type { DeadlineAlert } from '../../hooks/useDeadlineAlerts';
import { daysUntil } from '../../components/SubmissionBoxes/useBoxLabels';

type T = (key: string, params?: Record<string, string | number>) => string;

/** Rows about a date still ahead: their right side says when, in green, until it passes. */
const UPCOMING: ReadonlySet<DeadlineAlert['type']> = new Set([
  'exam-registered',
  'exam-reg-opens',
  'exam-reg',
  'assignment',
  'assignment-new',
]);

const H = 3_600_000;

/**
 * "Zítra · 11:00", "Dnes · 8:00", "So 21. 11. · 8:00", in the events' words
 * (formatEventWhen). No "od": an exam's time is when it starts.
 */
export function dayAndTime(at: Date, now: number, language: string, t: T): string {
  const locale = language === 'cz' ? 'cs' : 'en';
  const clock = at.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const days = daysUntil(at, now);
  const date = at.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
  });
  const day =
    days <= 0
      ? t('deadlines.today')
      : days === 1
        ? t('deadlines.tomorrow')
        : date.charAt(0).toUpperCase() + date.slice(1);
  return `${day} · ${clock}`;
}

/**
 * The right side of a row about a date still ahead, or null once it has
 * passed (or the row is not about one). A running clock in hours for the last
 * two days of a registration or a box; the day and time otherwise, and always
 * for the student's own exam, which has a fixed start.
 */
export function upcomingLabel(
  alert: DeadlineAlert,
  now: number,
  language: string,
  t: T
): string | null {
  if (!UPCOMING.has(alert.type) || !alert.deadline) return null;
  const ms = alert.deadline.getTime() - now;
  if (ms <= 0) return null;
  if (ms > 48 * H) {
    // A new box is weeks away as often as not: its date, as Odevzdávárny says it.
    if (alert.type === 'assignment-new') {
      const locale = language === 'cz' ? 'cs' : 'en';
      const date = alert.deadline.toLocaleDateString(locale, { day: 'numeric', month: 'numeric' });
      return t('odevzdavarny.until', { date });
    }
    return dayAndTime(alert.deadline, now, language, t);
  }
  if (alert.type === 'exam-registered') return dayAndTime(alert.deadline, now, language, t);
  const h = Math.floor(ms / H);
  return h < 1 ? t('deadlines.lessThanHour') : t('deadlines.hoursLeft', { h });
}

/** How long ago a row arrived: "5 min", "2 h", "Včera", "3 d", "2 týd.", as Teams says it. */
export function ageLabel(arrivedAt: number, now: number, t: T): string {
  const min = Math.max(1, Math.floor((now - arrivedAt) / 60_000));
  if (min < 60) return t('notifications.age.minutes', { n: min });
  const days = -daysUntil(new Date(arrivedAt), now);
  if (days <= 0) return t('notifications.age.hours', { n: Math.floor(min / 60) });
  if (days === 1) return t('notifications.yesterday');
  if (days < 7) return t('notifications.age.days', { n: days });
  return t('notifications.age.weeks', { n: Math.floor(days / 7) });
}
