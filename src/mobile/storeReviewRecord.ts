import { IndexedDBService, STORE_REVIEW_KEY } from '../services/storage/IndexedDBService';
import type { StoreReviewState } from '../utils/storeReviewDecision';

/**
 * The store-rating record on the device (see storeReview.ts), and the one queue
 * every read-and-rewrite of it goes through, shared with storeReviewCount.ts.
 */

export async function read(): Promise<StoreReviewState | null> {
  return (
    ((await IndexedDBService.get('meta', STORE_REVIEW_KEY)) as StoreReviewState | undefined) ?? null
  );
}

/**
 * Every read-and-rewrite of the record runs one after another. Returning from
 * the background counts a day while a success moment may be asking; unserialised,
 * the later write was built on the earlier read and erased the other's change —
 * a lost `lastAskedDay` meant asking again inside the 120-day break.
 */
let queue: Promise<unknown> = Promise.resolve();
export function serially<T>(step: () => Promise<T>): Promise<T> {
  const run = queue.then(step);
  queue = run.catch(() => undefined);
  return run;
}
