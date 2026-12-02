import { useAppStore } from '../store/useAppStore';
import {
  IndexedDBService,
  SUPPORT_GRANTED_KEY,
  SUPPORTER_UNTIL_KEY,
} from '../services/storage/IndexedDBService';
import { logError } from '../utils/reportError';
import { extendBadge } from '../utils/supportBadge';
import type { SupportStore } from './purchases';

/**
 * Podpořit reIS: turning a store purchase into badge days on the device, once
 * per purchase (mobile/support.ts calls it from the buy and the recovery).
 */

/**
 * One grant at a time: a purchase call and the boot/resume recovery can see the
 * same Play purchase, and both must not add its 30 days.
 */
let chain: Promise<unknown> = Promise.resolve();
export function serially<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

/**
 * Play tokens already turned into days, newest last; a few dozen at most.
 * `null` when they cannot be read: then nothing may be written over them.
 */
async function grantedTokens(): Promise<string[] | null> {
  try {
    const t = (await IndexedDBService.get('meta', SUPPORT_GRANTED_KEY)) as string[] | undefined;
    return Array.isArray(t) ? t : [];
  } catch (e) {
    logError('Mobile.support.granted', e);
    return null;
  }
}

/**
 * Tokens whose days are already in `supporterUntil` in this session but not
 * yet on the device (the save failed). A retry saves the same end again; it
 * never adds the days a second time.
 */
const unsaved = new Set<string>();

export interface Grant {
  /** The badge end now shown; null when nothing could be applied (deferred). */
  end: string | null;
  /** Both the end and the token are on the device. Only then may Play's copy be consumed. */
  saved: boolean;
}

async function save(end: string, tokens: string[] | null): Promise<boolean> {
  try {
    await IndexedDBService.setMany('meta', [
      [SUPPORTER_UNTIL_KEY, end],
      ...(tokens ? ([[SUPPORT_GRANTED_KEY, tokens.slice(-50)]] as const) : []),
    ]);
    return true;
  } catch (e) {
    logError('Mobile.support.grant', e);
    return false;
  }
}

/**
 * Adds 30 days for a purchase, once per Play token (none on iOS). The new end
 * and the token are written in ONE transaction: a token saved without its
 * days would make the next recovery skip them and consume a paid purchase.
 * A purchase whose grant was not saved is never consumed, so Play keeps it
 * (acknowledged, so not refunded) and the next start grants it from there.
 */
export async function grant(purchaseDate: string, token: string | undefined): Promise<Grant> {
  const current = useAppStore.getState().supporterUntil;
  if (!token) {
    // iOS: StoreKit keeps the purchase; the next start reads it back if this fails.
    const end = extendBadge(current, purchaseDate);
    useAppStore.getState().setSupporterUntil(end);
    return { end, saved: await save(end, null) };
  }
  const seen = await grantedTokens();
  // Unreadable: neither grant nor write, and keep Play's copy for a later start.
  if (!seen) return { end: null, saved: false };
  if (seen.includes(token)) return { end: current, saved: true };
  // Every token whose days are already in `current` goes into the same write:
  // an end saved without them would let the next start grant them again.
  const pending = [...unsaved].filter((t) => !seen.includes(t) && t !== token);
  const tokens = [...seen, ...pending, token];
  if (unsaved.has(token) && current) {
    const saved = await save(current, tokens);
    if (saved) unsaved.clear();
    return { end: current, saved };
  }
  const end = extendBadge(current, purchaseDate);
  // Shown at once either way: the student paid.
  useAppStore.getState().setSupporterUntil(end);
  const saved = await save(end, tokens);
  if (saved) unsaved.clear();
  else unsaved.add(token);
  return { end, saved };
}

/** Consumes a Play purchase whose grant is on the device; a failure is retried at the next start. */
export async function consume(store: SupportStore, token: string): Promise<void> {
  try {
    await store.finish(token);
  } catch (e) {
    logError('Mobile.support.finish', e);
  }
}
