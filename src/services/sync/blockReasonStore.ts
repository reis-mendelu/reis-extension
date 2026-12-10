import { getPlatform } from '../../platform';
import { logError } from '../../utils/reportError';

/**
 * IS's reasons by term id, kept on the device between runs of the sync.
 *
 * The sync's own memory of the last exam list starts empty whenever the
 * extension's content script is loaded again (every IS page load) or the app
 * starts cold, so the 24 h promise in examBlockReasons needs a copy that
 * survives that: platform storage (chrome.storage.local in the extension, the
 * app's preferences on the phone). It holds IS's sentences and when they were
 * read, nothing else, and never leaves the device.
 */
export interface StoredReasons {
  reasons: string[];
  at: number;
}

const KEY = 'exam_block_reasons';

export async function loadStoredReasons(): Promise<Record<string, StoredReasons>> {
  try {
    const v = await getPlatform().storage.get(KEY);
    return v && typeof v === 'object' ? (v as Record<string, StoredReasons>) : {};
  } catch {
    // No platform (a test, or a host without storage): the in-memory list still works.
    return {};
  }
}

export async function saveStoredReasons(map: Record<string, StoredReasons>): Promise<void> {
  try {
    await getPlatform().storage.set(KEY, map);
  } catch (e) {
    logError('Sync.saveStoredReasons', e);
  }
}
