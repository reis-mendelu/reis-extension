import { browser } from 'wxt/browser';
import { trackFeatureSignal } from '../api/featureUsage';
import { ChromeAsyncStorage } from '../services/storage/ChromeAsyncStorage';
import { schoolFor } from '../utils/school';
import { SCHOOL_PROFILES, isSchoolId } from '../utils/schoolProfiles';
import type { SchoolId } from '../utils/schoolProfiles';
import { SEEN_SCHOOL_KEY, originPattern } from '../utils/schoolPermissions';
import type { PopupFacts } from './popupView';

/** The popup's three counters (spec 2026-12-01, "Counting"). */
export type PopupSignal = 'screen_popup' | 'popup_open_is';

/**
 * Everything the popup asks of the browser, so the dev webapp can render it
 * with a stub (dev/popup.web.tsx) and the screen can be measured there.
 */
export interface PopupBrowser {
  facts(): Promise<PopupFacts>;
  /** Re-read the facts when a host is granted or revoked while the popup is open. */
  onPermissionsChange(listener: () => void): void;
  /** Switch to an open IS tab of the school, or open its IS. Closes the popup. */
  openIs(school: SchoolId): void;
  /**
   * The browser's prompt for the school's host. Must be the first call in the
   * click handler (a user gesture), and nothing may follow its `await`: the
   * prompt can close the popup, and with it this page's code. The background
   * takes over on `permissions.onAdded` (background/schoolScripts.ts).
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
      const [open] = await browser.tabs.query({ url: originPattern(host) }).catch(() => []);
      if (open?.id !== undefined) {
        await browser.tabs.update(open.id, { active: true });
        if (open.windowId !== undefined) {
          await browser.windows.update(open.windowId, { focused: true });
        }
      } else {
        await browser.tabs.create({ url: `https://${host}/auth/` });
      }
      window.close();
    })();
  },

  requestHost(school) {
    return browser.permissions.request({ origins: [originPattern(SCHOOL_PROFILES[school].host)] });
  },

  count(signal, school) {
    void trackFeatureSignal(signal, schoolFor(SCHOOL_PROFILES[school]));
  },
};
