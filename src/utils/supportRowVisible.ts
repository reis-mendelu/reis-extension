import { isBadgeValid } from './supportBadge';
import { SUPPORT_APPEAL_ON } from './supportAppealSwitch';
import {
  EXPIRY_ROW_DAYS,
  isExamMonth,
  pragueDay,
  windowOf,
  type SupportRow,
} from './supportAppeal';

/**
 * Whether Novinky shows Podpořit reIS's open row right now (step 2; when a row
 * opens is utils/supportAppeal). Checked at every render, not only when the
 * log is evaluated: a badge bought from Profil, the clock passing into
 * January, the end of an appeal's semester, an expiry notice's 14 days
 * running out, or entering the demo
 * hides it at once.
 */
export function supportRowShows(
  row: SupportRow | null,
  s: { now: number; badgeEnd: string | null; hasProducts: boolean; demo?: boolean }
): boolean {
  if (!SUPPORT_APPEAL_ON || !row || !s.hasProducts || s.demo) return false;
  if (isBadgeValid(s.badgeEnd, s.now)) return false;
  if (row.kind === 'expiry') {
    // Its id carries the badge's end: past its 14 days it goes, even while
    // reIS stays open across them.
    const end = Date.parse(row.id.slice('expiry:'.length));
    return Number.isFinite(end) && s.now - end < EXPIRY_ROW_DAYS * 86_400_000;
  }
  const today = pragueDay(new Date(s.now));
  if (isExamMonth(today)) return false;
  // An appeal belongs to its semester (`appeal:<window>:<n>`): an October ask
  // left open does not come back in February.
  if (row.kind === 'appeal') return row.id.split(':')[1] === windowOf(today);
  return true;
}

/** The row Novinky shows, from the store's state; the same object, so a selector re-renders only on a change. */
export function visibleSupportRow(s: {
  supportRow: SupportRow | null;
  supporterUntil: string | null;
  supportProducts: readonly unknown[];
  now: Date;
  demoMode: boolean;
}): SupportRow | null {
  const shows = supportRowShows(s.supportRow, {
    now: s.now.getTime(),
    badgeEnd: s.supporterUntil,
    hasProducts: s.supportProducts.length > 0,
    demo: s.demoMode,
  });
  return shows ? s.supportRow : null;
}
