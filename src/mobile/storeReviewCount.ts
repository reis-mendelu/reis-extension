import { trackFeatureSignal, type FeatureSignal } from '../api/featureUsage';
import { IndexedDBService, STORE_REVIEW_KEY } from '../services/storage/IndexedDBService';
import { logError } from '../utils/reportError';
import { read, serially } from './storeReviewRecord';

const KEY = STORE_REVIEW_KEY;

/**
 * Counts an ask the OS took. The label is kept in the record until reIS has it,
 * because the ask is only made once in 120 days: a send lost to bad wi-fi would
 * otherwise be lost for good, and retried at the next open (noteAppUsedToday).
 */
export async function reportAsk(signal: FeatureSignal): Promise<void> {
  try {
    await serially(async () => {
      const state = await read();
      if (state) await IndexedDBService.set('meta', KEY, { ...state, unreportedAsk: signal });
    });
    await sendUnreportedAsk();
  } catch (e) {
    logError('Mobile.storeReview.reportAsk', e);
  }
}

/**
 * One send at a time, shared by every caller: trackFeatureSignal answers true at
 * once for a label already in flight, so a second caller would clear the record
 * while the first send could still fail.
 */
let sending: Promise<void> | null = null;
export function sendUnreportedAsk(): Promise<void> {
  sending ??= (async () => {
    const pending = (await read())?.unreportedAsk;
    if (!pending || !(await trackFeatureSignal(pending as FeatureSignal))) return;
    await serially(async () => {
      const state = await read();
      if (state?.unreportedAsk === pending) {
        await IndexedDBService.set('meta', KEY, { ...state, unreportedAsk: null });
      }
    });
  })().finally(() => {
    sending = null;
  });
  return sending;
}
