import { getPlatform } from '../platform';
import { UIS_AUTH_COOKIE, buildRestoreScript, isPlausibleToken } from '../platform/sessionToken';
import { logError } from '../utils/reportError';
import { DemoModeError, isDemoMode } from '../errors/demoMode';
import { useAppStore } from '../store/useAppStore';
import { BROWSING_TOOLBAR, armOpenInBrowser, type HandoffBrowser } from './openInBrowser';
import { handToSystem } from './handToSystem';
import { currentSchool } from '../utils/school';

/**
 * Opening external links without escaping to the system browser.
 *
 * On Capacitor a `target="_blank"` link — or a `window.open` — hands the URL to
 * the SYSTEM BROWSER, which has none of the app's IS session. The student taps
 * "Žádost na studijní oddělení" and lands on a login page instead of their
 * document. An IS link therefore stays in an in-app WebView that is given the
 * session two ways: a `Cookie` header on the first request, and the host app's
 * cookie store for every navigation after it.
 */

/** Only these reach a browser; mailto: and tel: belong to the platform. */
const OPENABLE_PROTOCOL = /^https?:$/;

/**
 * The one host whose pages need the session the app holds: the installed
 * school's IS (utils/school.ts; the phone installs MENDELU), matched exactly.
 *
 * Only this host is given the session, and only this host gets a WebView that
 * shares the app's own cookie store. Any third-party link gains nothing from
 * staying inside the app, is better off in the browser the student actually
 * uses, and must never be handed a view that can read an IS session.
 */
const isAppSessionHost = (hostname: string): boolean =>
  hostname.toLowerCase() === currentSchool.host;

/**
 * Hosts whose links open in their own app. In the in-app browser Instagram is
 * the web page, signed out ("doesn't open it in the Instagram app"); handed to
 * the OS it opens the Instagram app, or the browser when it is not installed.
 * A programme's Discord invite (discord.gg, discord.com/invite) is the same: in
 * the in-app browser a signed-out page asking to open the app.
 */
const HAS_OWN_APP = /(^|\.)(instagram\.com|discord\.gg|discord\.com)$/i;

function hasOwnApp(url: string): boolean {
  try {
    return HAS_OWN_APP.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function needsAppSession(url: string): boolean {
  try {
    return isAppSessionHost(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * The absolute http(s) URL to hand a browser, or null if this is not something
 * that may leave the app: a malformed URL, a non-http scheme, or one of the
 * app's own pages.
 *
 * Same-origin, not just "is it http": Capacitor serves the app from
 * http://localhost on Android, so a protocol check alone would happily hand the
 * app's OWN page to the in-app browser.
 */
export function validateExternalUrl(url: string): string | null {
  try {
    const parsed = new URL(url, window.location.href);
    if (!OPENABLE_PROTOCOL.test(parsed.protocol)) return null;
    if (parsed.origin === window.location.origin) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * The URL a click should open externally, or null to leave the event alone.
 *
 * Split from the listener so the rules are testable without a plugin: which
 * clicks count is the part that gets this wrong, not the opening itself.
 */
export function externalHrefFromClick(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;

  const target = event.target as Element | null;
  // closest, not the target itself: every one of these links wraps an icon and
  // label, so the click always lands on a descendant.
  const anchor = target?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null;
  if (!anchor) return null;
  if (anchor.getAttribute('aria-disabled') === 'true') return null;
  // An element that opens itself natively — the venue link hands its
  // coordinates to Apple Maps / the Android map chooser rather than to a
  // browser. This listener is installed in the CAPTURE phase, so it runs
  // BEFORE React's onClick: the component calling `preventDefault` cannot stop
  // it, because `defaultPrevented` is still false when we look. The venue
  // therefore opened twice, in Maps and in a browser tab. The opt-out has to
  // live on the element, which is the only thing both handlers can see.
  if (anchor.getAttribute('data-native-open') === 'true') return null;

  // getAttribute, not .href: the property resolves a missing href to the
  // current page, which would open the app in a browser window. DocsSheet
  // renders exactly that while the study id is still unresolved.
  const href = anchor.getAttribute('href');
  if (!href) return null;

  return validateExternalUrl(href);
}

/**
 * Opens a URL outside the app's own view.
 *
 * Off Capacitor this is the `window.open` every call site used to do inline.
 * The plugin import is lazy, so THIS module adds no plugin weight to a
 * non-Capacitor build.
 *
 * Scoped to this file on purpose. The older wording — "the extension bundle
 * never pulls in `@capgo/capacitor-inappbrowser`" — was false, and the same
 * false generalisation appeared in `saveDeps.ts`; see the note there for the
 * modules that do pull Capacitor runtime into the extension's main chunk.
 */
/**
 * How long the scrim may stay up waiting for a page that never arrives.
 *
 * `pageLoadError` covers the ordinary failures, but a request that simply hangs
 * fires nothing at all, and a scrim with no way out is worse than no scrim.
 * After this the app stops claiming to be working and lets the student try
 * again; the browser is still free to appear on its own afterwards.
 */
const PRESENT_TIMEOUT_MS = 20_000;

/**
 * Resolves when the WebView is actually on screen — which is NOT when
 * `openWebView` resolves.
 *
 * That call resolves as soon as the native side accepts it: in
 * `InAppBrowserPlugin.swift` `call.resolve` runs at the end of the setup block,
 * and with `isPresentAfterPageLoad` true the `presentView` beside it is skipped
 * — the browser is presented later, once the page has loaded. Awaiting the call
 * therefore says nothing about whether the student can see anything yet, and
 * the first version of the opening spinner cleared on it, so it was on screen
 * for a few milliseconds: "I don't see any spinner".
 *
 * Subscribed BEFORE the open, or a page that loads immediately fires into a
 * listener that does not exist yet.
 */
async function presentation(browser: {
  addListener: (
    event: string,
    fn: () => void
  ) => Promise<{ remove: () => Promise<void> } | undefined>;
}): Promise<{ done: Promise<void> }> {
  let settle = () => {};
  const done = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const handles = await Promise.all([
    // Any of these ends the wait: the page is up, it is not coming, or the
    // student has already closed the browser. `closeEvent` is the one that
    // matters if the other two ever stop firing — without it a silent failure
    // would leave the scrim underneath the browser, and still there when it
    // closes. The timeout below is the last resort, not the plan.
    browser.addListener('browserPageLoaded', () => settle()).catch(() => undefined),
    browser.addListener('pageLoadError', () => settle()).catch(() => undefined),
    browser.addListener('closeEvent', () => settle()).catch(() => undefined),
  ]);
  const timer = setTimeout(settle, PRESENT_TIMEOUT_MS);
  void done.then(() => {
    clearTimeout(timer);
    for (const handle of handles) void handle?.remove?.();
  });
  return { done };
}

export async function openExternal(url: string): Promise<void> {
  // Same guard as fetchWithAuth, first statement so no request can escape:
  // this is the other chokepoint a reviewer's tap could reach MENDELU's real
  // login through.
  if (isDemoMode()) throw new DemoModeError();

  // Validated here, not only in externalHrefFromClick: StudentScreen and
  // NotificationsSheet call this directly, and a notification's `link` is
  // data from outside the app. Without this, a `javascript:` or app-scheme
  // URL would reach window.open or a native scheme handler untouched.
  const target = validateExternalUrl(url);
  if (!target) {
    logError('Mobile.openExternal', new Error('Refused to open a non-external URL'));
    return;
  }

  if (getPlatform().kind !== 'capacitor') {
    window.open(target, '_blank', 'noopener,noreferrer');
    return;
  }

  // Before the scrim goes up: no browser is coming for it to wait on.
  if (hasOwnApp(target)) {
    handToSystem(target);
    return;
  }

  // Raised around the WHOLE open, including the dynamic import and the token
  // read, and lowered whether it succeeds or throws. The in-app browser is
  // withheld until a desktop IS page has loaded end to end and the plugin
  // refuses to present it any earlier, so without this the tap has no answer
  // at all for those seconds: "there's no loading so it seems the button is
  // not working". Read by ExternalLinkOverlay, which is what the student sees.
  useAppStore.getState().setExternalOpening(true);
  try {
    const { InAppBrowser } = await import('@capgo/capacitor-inappbrowser');

    // Anything that does not need our session goes to the real browser —
    // Chrome Custom Tabs on Android, SFSafariViewController on iOS. Both carry
    // the student's own cookies, a visible URL bar, and pinch-to-zoom, which
    // the plain WebView withheld: a desktop IS page at 390px is unreadable
    // without it, and that was the complaint.
    if (!needsAppSession(target)) {
      await InAppBrowser.open({ url: target });
      return;
    }

    // The in-app WebView makes its OWN requests and sees none of the transport's
    // work, so it arrived at IS unauthenticated and the student was asked to
    // sign in again to read their own document.
    //
    // The cookie travels BOTH ways, and it has to.
    //
    // `headers` covers the one request the plugin builds
    // (WKWebViewController.createRequest) — that is the mechanism the native
    // transport already relies on for iOS (see buildCookieDelivery: on iOS the
    // header works and seeding the jar alone 403s). But it is only that one
    // request. Every link the student taps inside the page is a navigation the
    // plugin did not build, so it carries no header, and the first version of
    // this shipped exactly that: "IS cookies don't stay when I click on
    // external link (they show content but clicking on something shows
    // required login into IS - strange)". Authenticated page, login screen on
    // the next tap.
    //
    // So the cookie also goes into the jar, which is where a WebView looks on
    // every navigation. That needs `useSharedDataStore` below: on iOS 17+ capgo
    // gives its WebView an isolated `WKWebsiteDataStore(forIdentifier:)` (see
    // BrowsingDataStoreSupport) while `CapacitorCookies` writes to the HOST
    // app's store, so without the flag a seeded cookie lands in a jar this
    // WebView never reads — which is why an earlier attempt at this was
    // abandoned. The flag makes the store the same one.
    //
    // No token — a lapsed session — sends no header at all, deliberately: IS's
    // login page is then the honest destination, and throwing here would make
    // the tap look dead. loadStoredToken rejects rather than returning empty
    // when the keychain has nothing or cannot be read, which is the same
    // "is there one?" question buildInAppLoginDeps asks it.
    // https only, and checked here rather than trusted from the platform: the
    // app's cleartext-HTTP blocking lives in the iOS and Android configs, which
    // is the wrong place for this to depend on — a plugin default or an ATS
    // exception changed later would silently turn this line into the student's
    // session in cleartext. `validateExternalUrl` deliberately allows http for
    // ordinary links; only the credential-bearing branch requires https.
    const isSecure = new URL(target).protocol === 'https:';
    const { loadStoredToken } = await import('../platform/tokenStore');
    const token = isSecure ? await loadStoredToken().catch(() => '') : '';
    // Lazy, like the plugin: the extension reaches this module too, and has no
    // in-app browser to send a stylesheet for IS pages to.
    const { buildPhoneFrameScript } = await import('./isPhoneFrame');

    // Registered first: the page can load before the open call even returns.
    // The handoff is the toolbar's "open in browser" button — see openInBrowser.
    const handoff = await armOpenInBrowser(
      InAppBrowser as unknown as HandoffBrowser,
      target,
      validateExternalUrl
    );
    const shown = await presentation(InAppBrowser as unknown as Parameters<typeof presentation>[0]);

    const opened = await InAppBrowser.openWebView({
      url: target,
      // The host, not a fixed string: the student should be able to see where
      // a link took them.
      title: new URL(target).hostname,
      isPresentAfterPageLoad: true,
      // IS's pages are built for a desktop; without this the WebView refuses
      // to zoom and half of them cannot be read on a phone. Android only —
      // iOS's WKWebView zooms by default.
      enableZoom: true,
      ...(token ? { headers: { Cookie: `${UIS_AUTH_COOKIE}=${token}` } } : {}),
      // The cookie is set by the PAGE, so it is there for every navigation
      // after the first — `headers` only covers the request the plugin builds.
      //
      // `document.cookie`, not `CapacitorCookies.setCookie`. That API was the
      // first attempt at this and it corrupted the token: it encodes the value
      // with `.urlPathAllowed`, which does not include `%`, and a real UISAuth
      // is URL-encoded base64 (`sessionToken.ts`, measured: "e.g. …%2F…"). So
      // `%2F` became `%252F`, IS saw a token that was not the student's, and
      // the second tap landed on the login page exactly as before.
      //
      // documentStart so the cookie exists before the page's own scripts run.
      // `buildRestoreScript` validates the token against an allowlist that
      // excludes `;` and `"` and throws otherwise, which is what makes putting
      // it in generated code safe.
      //
      // Guarded on `isPlausibleToken` rather than on `token` being truthy:
      // `buildRestoreScript` THROWS for a malformed one, and inside this try
      // that would abandon the open altogether — a dead tap instead of a page
      // with a login prompt on it. A token that fails the allowlist is treated
      // as no token, which is what the rest of this branch already does.
      //
      // The phone frame rides on the same hook, token or not: it is what makes
      // a desktop IS page readable at phone width (isPhoneFrame.ts), and a
      // lapsed session's login page needs it as much as any other.
      preShowScript: [
        isPlausibleToken(token) ? buildRestoreScript(token) : '',
        buildPhoneFrameScript(currentSchool.host),
      ]
        .filter(Boolean)
        .join('\n'),
      preShowScriptInjectionTime: 'documentStart' as const,
      // Reload, Android back through history, and the button out to a real
      // browser. No toolbarType: buttonNearDone is rejected with any but the default.
      ...BROWSING_TOOLBAR,
    }).catch((e: unknown) => {
      handoff.dispose();
      throw e;
    });
    handoff.bind(opened?.id);
    // The open call is done; the BROWSER is not. Hold the flag until it is.
    await shown.done;
  } catch (e) {
    // No toast: this runs from a document listener with no React context, so
    // there is no `t` to translate with. A plugin that fails to open is a
    // fault rather than a condition the student can act on, so telemetry is
    // the right destination.
    logError('Mobile.openExternal', e);
  } finally {
    // In `finally`, not after the await: a throw must not leave the overlay up
    // over an app that has stopped trying.
    useAppStore.getState().setExternalOpening(false);
  }
}

/**
 * Routes every `target="_blank"` link in the app through the in-app browser.
 *
 * A document-level interceptor rather than an edit per link, because a
 * hand-maintained list of these sites has already gone stale three times in
 * this plan — and this way the desktop tree is covered too, which matters if
 * the tablet path is ever supported.
 *
 * Capture phase so it runs before React's own handlers, and it deliberately
 * does NOT stopPropagation: a link inside a sheet may still need its onClick
 * to close it.
 *
 * Returns the uninstaller.
 */
export function installExternalLinkHandler(doc: Document = document): () => void {
  const onClick = (event: Event) => {
    const url = externalHrefFromClick(event as MouseEvent);
    if (!url) return;
    event.preventDefault();
    // Not `void`: openExternal rejects with DemoModeError in demo mode, and an
    // unhandled rejection is picked up by installErrorReporter's own
    // 'unhandledrejection' listener, which POSTs straight to Supabase without
    // passing through logError — so a deliberately blocked tap would be
    // transmitted as a crash report. Routing it through logError instead shows
    // the demo toast and reports nothing.
    void openExternal(url).catch((e) => logError('openExternal.click', e));
  };

  doc.addEventListener('click', onClick, true);
  return () => doc.removeEventListener('click', onClick, true);
}
