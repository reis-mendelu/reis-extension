import { IndexedDBService } from '../storage';
import { logError } from '../../utils/reportError';

/**
 * Vývěska was removed (10 Dec 2026). Its cached posts and open state stay on a
 * device that had it until something deletes them; this does, at boot.
 * Deleting a key that is not there is a no-op, so it needs no "done" mark.
 */
export const RETIRED_BULLETIN_KEYS = [
  'bulletin_posts',
  'bulletin_fetched_at',
  'bulletin_expanded',
] as const;

export async function retireBulletin(): Promise<void> {
  try {
    await Promise.all(RETIRED_BULLETIN_KEYS.map((key) => IndexedDBService.delete('meta', key)));
  } catch (err) {
    logError('Cleanup.retireBulletin', err);
  }
}
