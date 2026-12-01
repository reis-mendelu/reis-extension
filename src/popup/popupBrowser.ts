import { browser } from 'wxt/browser';
import { POPUP_COUNT_MESSAGE } from '../background/popupCounts';
import type { PopupSignal } from '../background/popupCounts';
import { ChromeAsyncStorage } from '../services/storage/ChromeAsyncStorage';
import { logError } from '../utils/reportError';
import { isReisOff } from '../utils/reisOff';
import { SCHOOL_PROFILES, isSchoolId } from '../utils/schoolProfiles';
import type { SchoolId } from '../utils/schoolProfiles';
import { SEEN_SCHOOL_KEY, authMatches, originPattern } from '../utils/schoolPermissions';
import type { PopupFacts } from './popupView';

/**
 * Everything the popup asks of the browser, so the dev webapp can render it
 * with a stub (dev/popup.web.tsx) and the screen can be measured there.
 */
export interface PopupBrowser {
  facts(): Promise<PopupFacts>;
  /** Re-read the facts when a host is granted or revoked while the popup is open. */
  onPermissionsChange(listener: () => void): void;
  /** Switch to an open reIS tab of the school, or open its IS. Closes the popup. */
  openIs(school: SchoolId): void;
  /**
   * The browser's prompt for the school's host. Must be the first call in the
   * click handler (a user gesture), and nothing may follow its `await`: the
   * prompt can close the popup, and with it this page's code. The background
   * takes over on `permissions.onAdded` (background/schoolScripts.ts).
   * Resolves false instead of rejecting.
   */
  requestHost(school: SchoolId): Promise<boolean>;
  count(signal: PopupSignal, school: SchoolId): void;
}

/** The real one, in the extension's popup. `browser` is Firefox's, or Chrome's `chrome`. */
export const extensionPopupBrowser: PopupBrowser = {
  async facts() {
    const [tabs, permissions, seen] = await Promise.all([
      browser.tabs.query({ active: true, currentWindow: true }).catch(() => []),
      browser.permissions.getAll().catch(() => ({ origins: [] as string[] })),
      ChromeAsyncStorage.get<string>(SEEN_SCHOOL_KEY),
    ]);
    return {
      // Readable for the tab in front because opening the popup grants `activeTab`.
      tabUrl: tabs[0]?.url ?? null,
      grantedOrigins: permissions.origins ?? [],
      seenSchool: seen && isSchoolId(seen) ? seen : null,
    };
  },

  onPermissionsChange(listener) {
    browser.permissions.onAdded.addListener(listener);
    browser.permissions.onRemoved.addListener(listener);
  },

  openIs(school) {
    const host = SCHOOL_PROFILES[school].host;
    void (async () => {
      try {
        // Only a page reIS runs on, and not one the student opened as plain IS.
        const tabs = await browser.tabs.query({ url: authMatches(host) });
        const open = tabs.find((t) => t.id !== undefined && !isReisOff(hashOf(t.url)));
        if (open?.id !== undefined) {
          await browser.tabs.update(open.id, { active: true });
          if (open.windowId !== undefined) {
            await browser.windows.update(open.windowId, { focused: true });
          }
        } else {
          await browser.tabs.create({ url: `https://${host}/auth/` });
        }
      } catch (e) {
        logError('Popup.openIs', e);
      }
      window.close();
    })();
  },

  requestHost(school) {
    try {
      return browser.permissions
        .request({ origins: [originPattern(SCHOOL_PROFILES[school].host)] })
        .then(
          (ok) => ok === true,
          () => false
        );
    } catch {
      return Promise.resolve(false);
    }
  },

  count(signal, school) {
    // Through the background, which outlives the popup (background/popupCounts.ts).
    browser.runtime.sendMessage({ type: POPUP_COUNT_MESSAGE, signal, school }).catch(() => {});
  },
};

function hashOf(url: string | undefined): string {
  try {
    return url ? new URL(url).hash : '';
  } catch {
    return '';
  }
}
