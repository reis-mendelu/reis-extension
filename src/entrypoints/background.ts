// FIRST: the background is MENDELU (utils/installSchoolMendelu.ts).
import '@/utils/installSchoolMendelu';
import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { identifyTileRequest, OSM_TILE_ORIGINS } from '../utils/osmTileIdentity';
import { injectIntoOpenTabs, syncSchoolScripts } from '../background/schoolScripts';
import type { SchoolScriptsApi } from '../background/schoolScripts';
import { trackFeatureSignal } from '../api/featureUsage';
import { schoolFor } from '../utils/school';
import { SCHOOL_PROFILES } from '../utils/schoolProfiles';
import { grantedSchoolIds } from '../utils/schoolPermissions';
import { popupCountRequest } from '../background/popupCounts';

const POKE_ALARM = 'reis-bg-poke';
const POKE_PERIOD_MINUTES = 15;

export default defineBackground(() => {
  // Use sendResponse+return true (not Promise-return) — WXT's browser polyfill does not
  // reliably relay async Promise returns to chrome.runtime.sendMessage callers in Chrome.
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type !== 'REIS_BG_FETCH') return false;

    const opts: RequestInit = {};
    if (message.options?.method) opts.method = message.options.method;
    if (message.options?.headers) opts.headers = message.options.headers;
    if (message.options?.body) opts.body = message.options.body;

    fetch(message.url, opts)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => sendResponse({ success: true, data: text }))
      .catch((e) => sendResponse({ success: false, error: String(e) }));

    return true; // keep the message channel open for async sendResponse
  });

  // Firefox only: name reIS on the campus map's OpenStreetMap tile requests.
  // Chrome does this with a declarativeNetRequest rule and has no webRequest
  // permission, so `chrome.webRequest` is undefined there. Inert until the
  // student grants the optional tile host from the map (osmTileAccess.ts).
  chrome.webRequest?.onBeforeSendHeaders.addListener(
    (details) => {
      const requestHeaders = identifyTileRequest(details, chrome.runtime.getURL(''));
      return requestHeaders ? { requestHeaders } : {};
    },
    { urls: OSM_TILE_ORIGINS, types: ['image', 'xmlhttprequest'] },
    ['blocking', 'requestHeaders']
  );

  // Register a periodic alarm to poke any open IS tab to re-sync.
  // Cannot fetch IS Mendelu from the SW directly (no session cookies), so the
  // alarm only nudges a tab that already has them.
  chrome.runtime.onInstalled.addListener(() => {
    chrome.alarms.create(POKE_ALARM, { periodInMinutes: POKE_PERIOD_MINUTES });
  });

  // reIS at the other UIS schools, whose hosts the student grants from the
  // popup (background/schoolScripts.ts). Re-registered on install, update and
  // browser start, and whenever a host is granted or revoked anywhere.
  const scriptsApi = browser as unknown as SchoolScriptsApi;
  /** True once the registered scripts match the grants. */
  const sync = () =>
    syncSchoolScripts(scriptsApi).then(
      () => true,
      () => false
    );
  browser.runtime.onInstalled.addListener(() => void sync());
  browser.runtime.onStartup.addListener(() => void sync());
  browser.permissions.onRemoved.addListener(() => void sync());
  browser.permissions.onAdded.addListener((added) => {
    const schools = grantedSchoolIds(added.origins ?? []);
    if (schools.length === 0) return;
    void sync().then((registered) => {
      // A school whose script did not register would be counted as on and
      // never run; the next start or grant retries the registration.
      if (!registered) return;
      for (const id of schools) {
        void injectIntoOpenTabs(scriptsApi, id).catch(() => {});
        // Here, not in the popup: the grant is certain only now, and the
        // prompt may have closed the popup (spec 2026-12-01, "Counting").
        void trackFeatureSignal('school_enabled', schoolFor(SCHOOL_PROFILES[id]));
      }
    });
  });

  // The toolbar popup's counts (background/popupCounts.ts): the popup may
  // close before a count of its own would reach the network.
  chrome.runtime.onMessage.addListener((message, sender) => {
    const count = popupCountRequest(message, sender, chrome.runtime.id, chrome.runtime.getURL(''));
    if (count) void trackFeatureSignal(count.signal, schoolFor(SCHOOL_PROFILES[count.school]));
    return false;
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== POKE_ALARM) return;
    // Every school's IS: a tab at a school whose host is not granted is not
    // matched, since its URL is hidden from reIS.
    const urls = Object.values(SCHOOL_PROFILES).map((p) => `*://${p.host}/*`);
    chrome.tabs.query({ url: urls }, (tabs) => {
      for (const tab of tabs) {
        if (tab.id === undefined) continue;
        chrome.tabs.sendMessage(tab.id, { type: 'REIS_BG_POKE' }).catch(() => {});
      }
    });
  });
});
