import { ChromeAsyncStorage } from '../services/storage/ChromeAsyncStorage';
import { SEEN_SCHOOL_KEY } from '../utils/schoolPermissions';
import { currentSchool } from '../utils/school';

/**
 * Records that reIS ran at this page's school, for the toolbar popup
 * (popup/popupView.ts). chrome.storage, not IndexedDB: the popup is a
 * top-level extension page and the iframe's IndexedDB is not reachable from
 * it in every browser. Written only when it changes.
 */
export async function rememberSchool(): Promise<void> {
  if (!ChromeAsyncStorage.available()) return;
  const id = currentSchool.id;
  if ((await ChromeAsyncStorage.get<string>(SEEN_SCHOOL_KEY)) !== id) {
    await ChromeAsyncStorage.set(SEEN_SCHOOL_KEY, id);
  }
}
