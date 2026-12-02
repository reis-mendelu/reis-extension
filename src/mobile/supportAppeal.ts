import { useAppStore } from '../store/useAppStore';
import {
  IndexedDBService,
  STORE_REVIEW_KEY,
  SUPPORT_APPEAL_KEY,
} from '../services/storage/IndexedDBService';
import { isDemoMode } from '../errors/demoMode';
import { logError } from '../utils/reportError';
import { SUPPORT_APPEAL_ON } from '../utils/supportAppealSwitch';
import { answerAppealLog, nextAppealLog, pragueDay, type AppealLog } from '../utils/supportAppeal';

/**
 * Podpořit reIS's Novinky rows on the phone (step 2; the rules are
 * utils/supportAppeal.ts): the launch row, the appeal and the expiry notice.
 *
 * The log stays on the device (`meta.support_appeal`, kept through a
 * sign-out). Nothing about it leaves: no counter, as a row's label on the
 * install id would say whether the install has or had a badge. The sheet's own
 * `screen_support` counts every open, these rows' included.
 *
 * Never a system notification: novinkyNotifications posts only the deadline
 * and feed rows (guard: podporitRowsStayInNovinky.test.ts).
 */

/** Today and now; the dev webapp injects them to walk the calendar. */
export interface AppealClock {
  today: string;
  now: number;
}
const realClock = (): AppealClock => ({ today: pragueDay(new Date()), now: Date.now() });
let clockNow: () => AppealClock = realClock;
/** The dev webapp's calendar walk (dev/supportStub.ts) and nothing else: the answers then fall on its day too. */
export function setAppealClock(clock: AppealClock): void {
  if (import.meta.env.DEV) clockNow = () => clock;
}

/** Every read-and-rewrite of the log runs one after another: a lost ask breaks the cap of 4. */
let queue: Promise<unknown> = Promise.resolve();
function serially<T>(step: () => Promise<T>): Promise<T> {
  const run = queue.then(step);
  queue = run.catch(() => undefined);
  return run;
}

async function readLog(): Promise<AppealLog | null> {
  return (
    ((await IndexedDBService.get('meta', SUPPORT_APPEAL_KEY)) as AppealLog | undefined) ?? null
  );
}

/**
 * Rows answered and seen in this session. A refresh queued before a tap reads
 * the log from before it; these keep that read from bringing the row (or the
 * bell's count) back.
 */
const answered = new Set<string>();
const seenHere = new Set<string>();

function show(log: AppealLog | null): void {
  const open = log?.open && !answered.has(log.open.id) ? log.open : null;
  const seenId = open && seenHere.has(open.id) ? open.id : (log?.seenId ?? null);
  useAppStore.getState().setSupportRow(open, seenId);
}

/**
 * At boot (once the products are in) and on every resume: opens the row that
 * is due, closes one that is over. The log is written BEFORE a row shows; if
 * it cannot be written, no new row shows.
 */
export function refreshSupportAppeal(clock: AppealClock = clockNow()): Promise<void> {
  if (!SUPPORT_APPEAL_ON) return Promise.resolve();
  return serially(async () => {
    if (isDemoMode()) return;
    let prev: AppealLog | null;
    let firstDay: string | null;
    try {
      prev = await readLog();
      const review = (await IndexedDBService.get('meta', STORE_REVIEW_KEY)) as
        { firstDay?: string } | undefined;
      firstDay = review?.firstDay ?? null;
    } catch (e) {
      logError('Mobile.supportAppeal.read', e);
      return;
    }
    const st = useAppStore.getState();
    const next = nextAppealLog(prev, {
      ...clock,
      firstDay,
      badgeEnd: st.supporterUntil,
      hasProducts: st.supportProducts.length > 0,
    });
    if (JSON.stringify(next) !== JSON.stringify(prev)) {
      try {
        await IndexedDBService.set('meta', SUPPORT_APPEAL_KEY, next);
      } catch (e) {
        logError('Mobile.supportAppeal.write', e);
        // Unrecorded, a row could come back at every start: keep only one
        // that was already recorded as open.
        show(prev && next.open?.id === prev.open?.id ? prev : null);
        return;
      }
    }
    show(next);
  });
}

/**
 * "Teď ne", or the tap that opened the sheet, on the row Novinky shows. Hidden
 * at once, even if unrecorded. Only that row is answered: a stale tap never
 * answers a newer row the log has opened since.
 */
export function answerSupportRow(today: string = clockNow().today): Promise<void> {
  const { supportRow, supportRowSeenId, setSupportRow } = useAppStore.getState();
  if (!supportRow) return Promise.resolve();
  const id = supportRow.id;
  answered.add(id);
  setSupportRow(null, supportRowSeenId);
  return serially(async () => {
    try {
      const log = await readLog();
      if (log?.open?.id === id)
        await IndexedDBService.set('meta', SUPPORT_APPEAL_KEY, answerAppealLog(log, today));
    } catch (e) {
      logError('Mobile.supportAppeal.answer', e);
    }
  });
}

/** Novinky was opened with the row in it: the bell stops counting it. */
export function markSupportRowSeen(): Promise<void> {
  const { supportRow, supportRowSeenId, setSupportRow } = useAppStore.getState();
  if (!supportRow || supportRowSeenId === supportRow.id) return Promise.resolve();
  seenHere.add(supportRow.id);
  setSupportRow(supportRow, supportRow.id);
  return serially(async () => {
    try {
      const log = await readLog();
      if (log?.open?.id === supportRow.id)
        await IndexedDBService.set('meta', SUPPORT_APPEAL_KEY, { ...log, seenId: supportRow.id });
    } catch (e) {
      logError('Mobile.supportAppeal.seen', e);
    }
  });
}
