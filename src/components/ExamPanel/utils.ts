/**
 * ExamPanel Shared Utilities
 */
import { parseRegistrationStart } from '../../utils/termUtils';
import type { ExamSection, ExamTerm } from '../../types/exams';
import { isTermBlocked } from '../../utils/exams/blockReasons';

export type SectionState =
  | { type: 'registered' }
  | { type: 'open'; openCount: number }
  | { type: 'opening'; earliest: Date }
  | { type: 'noInfo' } // terms exist but no registration info yet
  | { type: 'empty' }; // no terms at all

export function getSectionState(section: ExamSection, now: Date): SectionState {
  if (!section.terms.length) return { type: 'empty' };

  const openCount = section.terms.filter(
    (t) =>
      t.canRegisterNow === true &&
      !t.full &&
      !(t.capacity && t.capacity.occupied >= t.capacity.total)
  ).length;
  if (openCount > 0) return { type: 'open', openCount };

  // A term from "Kam se přihlásit nemohu?", or one IS gave a reason for, keeps
  // IS's dates, but they never open for this student — its start is not an
  // "opens on".
  const futureDates = section.terms
    .filter((t) => !isTermBlocked(t, now, section))
    .map((t) => (t.registrationStart ? parseRegistrationStart(t.registrationStart) : null))
    .filter((d): d is Date => d !== null && d > now)
    .sort((a, b) => a.getTime() - b.getTime());
  if (futureDates.length) return { type: 'opening', earliest: futureDates[0] };

  const allBlocked = section.terms.every(
    (t) =>
      t.canRegisterNow === false ||
      t.full ||
      (t.capacity && t.capacity.occupied >= t.capacity.total)
  );
  if (allBlocked) return { type: 'empty' };

  return { type: 'noInfo' };
}

/**
 * The terms a student could move to: every term but the one they are on.
 *
 * The parser lists the registered term in `terms` too — the phone's card reads
 * its seats, form and Podrobnosti link from there — so a "change term" list
 * built from `terms` alone offered the student their own term, greyed out.
 */
export function alternativeTerms(section: ExamSection): ExamTerm[] {
  const mine = section.registeredTerm?.id;
  return bookableFirst(mine ? section.terms.filter((t) => t.id !== mine) : section.terms);
}

/**
 * Terms a student can book right now before the rest. IS lists terms by date,
 * so a student hunting for one to register for first scrolled past every full
 * term. Each group keeps the date order; the input is not changed.
 */
export function bookableFirst(terms: ExamTerm[]): ExamTerm[] {
  const bookable = (t: ExamTerm) =>
    t.canRegisterNow === true &&
    !t.full &&
    !(t.capacity && t.capacity.occupied + (t.capacity.reserve ?? 0) >= t.capacity.total);
  return [...terms.filter(bookable), ...terms.filter((t) => !bookable(t))];
}

/**
 * Get day of week abbreviation from date string.
 */
export function getDayOfWeek(dateString: string, t: (k: string) => string): string {
  const [day, month, year] = dateString.split('.').map(Number);
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return '';
  const date = new Date(year, month - 1, day);
  const idx = date.getDay();
  if (Number.isNaN(idx)) return '';
  const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  return t(`days.${dayKeys[idx]}`).substring(0, 2);
}

/**
 * Parse capacity string (e.g., "18/20") to percentage.
 */
export function capacityToPercent(capacity?: string): number {
  if (!capacity) return 0;
  const [occupied, total] = capacity.split('/').map(Number);
  if (isNaN(occupied) || isNaN(total) || total === 0) return 0;
  return Math.min(100, (occupied / total) * 100);
}

/**
 * Format timestamp to relative time string.
 */
export function formatRelativeTime(
  timestamp: number | null,
  t: (k: string) => string,
  lang: string
): string {
  if (!timestamp) return t('common.loading');

  const now = Date.now();
  const diffMs = now - timestamp;
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);

  if (diffMinutes < 1) return lang === 'cz' ? 'Právě teď' : 'Just now';
  if (diffMinutes < 60) return lang === 'cz' ? `Před ${diffMinutes} min` : `${diffMinutes} min ago`;
  if (diffHours < 24) return lang === 'cz' ? `Před ${diffHours} h` : `${diffHours} h ago`;

  const date = new Date(timestamp);
  return date.toLocaleDateString(lang === 'cz' ? 'cs-CZ' : 'en-US', {
    day: 'numeric',
    month: 'numeric',
  });
}
