import { loadSupport } from '../src/mobile/support';
import { refreshSupportAppeal, setAppealClock } from '../src/mobile/supportAppeal';
import {
  IndexedDBService,
  STORE_REVIEW_KEY,
  SUPPORT_APPEAL_KEY,
} from '../src/services/storage/IndexedDBService';
import { useAppStore } from '../src/store/useAppStore';

/**
 * Podpořit reIS on the dev webapp. With `?support=stub` (or `?support=restore`)
 * the DEV-only stub store in src/mobile/purchasesDevStub.ts answers, so the
 * Profil chip and the sheet render for verify-ui. Without the flag there is no
 * store in a browser and this only reads the kept badge, which is nothing.
 *
 * Step 2's Novinky rows, walked by hand (the phone evaluates them at every
 * start and resume; here, at every load):
 * - `appealDay=2026-10-08`: the Prague day the evaluation believes it is;
 * - `installDay=2026-10-01`: the install's first day (the store-rating record,
 *   which the browser never writes on its own);
 * - `supportEnd=2026-10-05T10:00:00Z`: a badge that ended then;
 * - `appealReset=1`: forget the rows' log first.
 * The log persists in this browser's IndexedDB between loads, so the ladder is
 * walked by changing `appealDay` and reloading.
 */
async function devAppeal(q: URLSearchParams): Promise<void> {
  const day = q.get('appealDay');
  if (!day) return;
  if (q.get('appealReset')) await IndexedDBService.delete('meta', SUPPORT_APPEAL_KEY);
  const install = q.get('installDay');
  if (install)
    await IndexedDBService.set('meta', STORE_REVIEW_KEY, {
      firstDay: install,
      lastDay: install,
      daysUsed: 1,
      lastAskedDay: null,
    });
  const end = q.get('supportEnd');
  if (end) useAppStore.getState().setSupporterUntil(new Date(end).toISOString());
  setAppealClock({ today: day, now: Date.parse(`${day}T11:00:00Z`) });
  await refreshSupportAppeal();
}

const params = new URLSearchParams(window.location.search);
void loadSupport().then(() => (import.meta.env.DEV ? devAppeal(params) : undefined));
