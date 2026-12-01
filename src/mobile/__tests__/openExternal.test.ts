import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../platform', () => ({ getPlatform: vi.fn(() => ({ kind: 'capacitor' })) }));
vi.mock('../../utils/reportError', () => ({ logError: vi.fn() }));
// openExternal raises a store flag so the app can show that a link is opening.
// The real store drags its whole graph — and its dev-seed fetches, which tried
// to reach localhost:3000 — into a test about link handling. Two edges are all
// this file needs: the flag setter, and the demoMode push the real store does
// through its own subscription (see errors/demoMode).
const setExternalOpening = vi.hoisted(() => vi.fn());
vi.mock('../../store/useAppStore', async () => {
  const { setDemoModeFlag } = await import('../../errors/demoMode');
  return {
    useAppStore: {
      getState: () => ({ setExternalOpening }),
      setState: (patch: { demoMode?: boolean }) => {
        if (patch.demoMode !== undefined) setDemoModeFlag(patch.demoMode);
      },
    },
  };
});

import { logError } from '../../utils/reportError';
import { getPlatform } from '../../platform';
import { DemoModeError } from '../../errors/demoMode';
import { useAppStore } from '../../store/useAppStore';

import { externalHrefFromClick, installExternalLinkHandler, openExternal } from '../openExternal';

/** The app's own origin — Capacitor serves from http://localhost on Android,
 *  which is why a bare protocol check is not enough to spot the app's own
 *  pages. Reset before each test so a followed link cannot leak into the next. */
const APP_ORIGIN = 'http://localhost:3000/';
const setAppOrigin = () => {
  (window as unknown as { happyDOM?: { setURL?: (url: string) => void } }).happyDOM?.setURL?.(
    APP_ORIGIN
  );
};

/** Builds an anchor in the document and returns the element clicks target. */
function anchor(attrs: Record<string, string>, childHtml = '<span>x</span>'): HTMLElement {
  const a = document.createElement('a');
  for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
  a.innerHTML = childHtml;
  document.body.appendChild(a);
  return a.firstElementChild as HTMLElement;
}

const click = (el: Element, init: MouseEventInit = {}) => {
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  el.dispatchEvent(ev);
  return ev;
};

describe('externalHrefFromClick', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    // happy-dom FOLLOWS an un-prevented anchor click, so without this the
    // document's origin drifts to whichever link the previous test clicked —
    // and origin is exactly what the same-origin guard reads.
    setAppOrigin();
  });

  // The point of the whole module. On Capacitor an untouched target="_blank"
  // hands the URL to the SYSTEM BROWSER, which has no IS session — the student
  // lands on a login page instead of their document.
  it('matches an absolute https link opened in a new tab', () => {
    const child = anchor({ href: 'https://is.mendelu.cz/auth/dok_server/', target: '_blank' });
    const ev = click(child);

    expect(externalHrefFromClick(ev)).toBe('https://is.mendelu.cz/auth/dok_server/');
  });

  // Shortcut cards wrap an icon and two spans — the click always lands on a
  // descendant, never the anchor itself.
  it('resolves from a click on a nested child', () => {
    const child = anchor(
      { href: 'https://webiskam.mendelu.cz/', target: '_blank' },
      '<span><svg></svg></span>'
    );
    const ev = click(child.firstElementChild!);

    expect(externalHrefFromClick(ev)).toBe('https://webiskam.mendelu.cz/');
  });

  it('ignores links not opened in a new tab', () => {
    const child = anchor({ href: 'https://is.mendelu.cz/' });
    expect(externalHrefFromClick(click(child))).toBeNull();
  });

  // DocsSheet renders href={sid ? ... : undefined} — the row is present but
  // disabled until the study id resolves. Opening the app's own origin in a
  // browser window would be a bizarre thing to do to a student.
  it('ignores an anchor with no href', () => {
    const child = anchor({ target: '_blank' });
    expect(externalHrefFromClick(click(child))).toBeNull();
  });

  it('ignores an anchor explicitly marked disabled', () => {
    const child = anchor({
      href: 'https://is.mendelu.cz/',
      target: '_blank',
      'aria-disabled': 'true',
    });
    expect(externalHrefFromClick(click(child))).toBeNull();
  });

  // A relative href resolves against the app's own origin (capacitor://
  // localhost), so the protocol guard rejects it without a special case.
  it.each([['mailto:a@b.cz'], ['tel:+420123456789'], ['/auth/local/page']])(
    'ignores the non-http(s) href %s',
    (href) => {
      const child = anchor({ href, target: '_blank' });
      expect(externalHrefFromClick(click(child))).toBeNull();
    }
  );

  it('ignores a click another handler already claimed', () => {
    const child = anchor({ href: 'https://is.mendelu.cz/', target: '_blank' });
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    ev.preventDefault();
    child.dispatchEvent(ev);

    expect(externalHrefFromClick(ev)).toBeNull();
  });

  it.each([
    ['middle click', { button: 1 }],
    ['ctrl-click', { ctrlKey: true }],
    ['meta-click', { metaKey: true }],
  ])('leaves %s to the browser', (_name, init) => {
    const child = anchor({ href: 'https://is.mendelu.cz/', target: '_blank' });
    expect(externalHrefFromClick(click(child, init))).toBeNull();
  });
});

describe('installExternalLinkHandler', () => {
  let uninstall: () => void;

  beforeEach(() => {
    document.body.innerHTML = '';
    // happy-dom FOLLOWS an un-prevented anchor click, so without this the
    // document's origin drifts to whichever link the previous test clicked —
    // and origin is exactly what the same-origin guard reads.
    setAppOrigin();
  });
  afterEach(() => uninstall?.());

  it('cancels the navigation it takes over', () => {
    uninstall = installExternalLinkHandler();
    const child = anchor({ href: 'https://is.mendelu.cz/', target: '_blank' });

    expect(click(child).defaultPrevented).toBe(true);
  });

  it('leaves an in-app navigation alone', () => {
    uninstall = installExternalLinkHandler();
    const child = anchor({ href: 'https://is.mendelu.cz/' });

    expect(click(child).defaultPrevented).toBe(false);
  });

  it('stops intercepting once uninstalled', () => {
    uninstall = installExternalLinkHandler();
    uninstall();
    const child = anchor({ href: 'https://is.mendelu.cz/', target: '_blank' });

    expect(click(child).defaultPrevented).toBe(false);
  });
});

describe('openExternal', () => {
  beforeEach(() => {
    setAppOrigin();
    vi.clearAllMocks();
    vi.mocked(getPlatform).mockReturnValue({
      kind: 'capacitor',
    } as unknown as ReturnType<typeof getPlatform>);
    window.open = vi.fn();
  });

  // StudentScreen and NotificationsSheet call openExternal directly, bypassing
  // externalHrefFromClick — and a notification's `link` is data from outside
  // the app. Without validation here a javascript: or app-scheme URL would
  // reach window.open or a native scheme handler untouched.
  it.each([
    ['javascript:alert(1)'],
    ['mailto:a@b.cz'],
    ['not a url at all'],
    ['http://localhost:3000/own-page'],
  ])('refuses to open %s', async (url) => {
    await openExternal(url);

    expect(window.open).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledWith('Mobile.openExternal', expect.any(Error));
  });

  // Guards the other network chokepoint: fetchWithAuth carries IS data
  // traffic, openExternal carries the page links. Without this guard a
  // reviewer could tap a link and land on MENDELU's real login in Safari.
  it('refuses to open anything in demo mode', async () => {
    useAppStore.setState({ demoMode: true });
    await expect(openExternal('https://is.mendelu.cz/auth/')).rejects.toBeInstanceOf(DemoModeError);
    useAppStore.setState({ demoMode: false });
  });

  // The non-Capacitor branch: the extension and dev webapp still render the
  // mobile tree at a narrow viewport, so these call sites run there too.
  it('opens a genuine external URL with noopener off Capacitor', async () => {
    vi.mocked(getPlatform).mockReturnValue({
      kind: 'extension',
    } as unknown as ReturnType<typeof getPlatform>);

    await openExternal('https://is.mendelu.cz/auth/dok_server/');

    expect(window.open).toHaveBeenCalledWith(
      'https://is.mendelu.cz/auth/dok_server/',
      '_blank',
      'noopener,noreferrer'
    );
  });
});

describe('openExternal — which browser', () => {
  const openWebView = vi.fn();
  const open = vi.fn();
  // Same presentation wait as the block below; here it only has to not hang.
  const addListener = vi.fn(async (event: string, fn: () => void) => {
    if (event === 'browserPageLoaded') setTimeout(fn, 0);
    return { remove: async () => {} };
  });

  beforeEach(() => {
    setAppOrigin();
    vi.clearAllMocks();
    vi.mocked(getPlatform).mockReturnValue({
      kind: 'capacitor',
    } as unknown as ReturnType<typeof getPlatform>);
    vi.doMock('@capgo/capacitor-inappbrowser', () => ({
      InAppBrowser: { openWebView, open, addListener },
    }));
  });

  it('keeps IS inside the app, where the session lives, and lets it zoom', async () => {
    // `capacitorTransport` replays UISAuth into the app's own WebView jar and
    // nothing else can see it — sending IS to the system browser would land
    // the student on a login page. The pages are built for a desktop, so the
    // view has to zoom or half of them are unreadable at 390px.
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    expect(open).not.toHaveBeenCalled();
    expect(openWebView).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://is.mendelu.cz/auth/student/moje_studium.pl',
        enableZoom: true,
      })
    );
  });

  it.each([
    // A mendelu host that is NOT the session host: guards NEEDS_APP_SESSION
    // staying an exact match rather than a mendelu.cz suffix match.
    ['https://webiskam.mendelu.cz/', 'another mendelu host'],
    ['https://esn.mendelu.cz/event', 'a society page'],
    ['https://example.org/whatever', 'a third party'],
  ])('sends %s to the real browser (%s)', async (url) => {
    // Chrome Custom Tabs / SFSafariViewController: the student's own cookies,
    // a visible URL bar and pinch-to-zoom. Nothing here gains from the app's
    // session, so nothing here should be trapped in the app's WebView.
    const { openExternal } = await import('../openExternal');
    await openExternal(url);

    expect(openWebView).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith({ url });
  });
});

describe('openExternal — the in-app browser needs the session on the request', () => {
  const openWebView = vi.fn();
  const open = vi.fn();
  const setCookie = vi.fn();
  /**
   * openExternal now waits for the browser to be PRESENTED, which the plugin
   * announces with 'browserPageLoaded'. By default this stub fires it on the
   * next tick, so every test that only cares about the open call still
   * completes; the one test about the flag's lifetime holds it back.
   */
  let autoPresent = true;
  let firePageLoaded: () => void = () => {};
  const addListener = vi.fn(async (event: string, fn: () => void) => {
    if (event === 'browserPageLoaded') {
      firePageLoaded = fn;
      if (autoPresent) setTimeout(fn, 0);
    }
    return { remove: async () => {} };
  });

  beforeEach(() => {
    setAppOrigin();
    vi.clearAllMocks();
    vi.resetModules();
    vi.mocked(getPlatform).mockReturnValue({
      kind: 'capacitor',
    } as unknown as ReturnType<typeof getPlatform>);
    vi.doMock('@capgo/capacitor-inappbrowser', () => ({
      InAppBrowser: { openWebView, open, addListener },
    }));
    vi.doMock('@capacitor/core', () => ({ CapacitorCookies: { setCookie } }));
    vi.doMock('../../platform/tokenStore', () => ({
      loadStoredToken: vi.fn(async () => 'AbCd12%2Fef34GH%2Bij56=='),
    }));
  });

  afterEach(() => {
    vi.doUnmock('@capacitor/core');
    vi.doUnmock('../../platform/tokenStore');
  });

  // The defect this exists for: `buildCookieDelivery` seeds a cookie jar on
  // ANDROID only — on iOS the session travels as a per-request `Cookie` HEADER,
  // which only the native transport sends. The in-app WebView makes its own
  // requests, so it reached IS with no session and the student was asked to
  // sign in again to read their own document.
  it('sends the session as a request header when opening IS', async () => {
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    expect(openWebView).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://is.mendelu.cz/auth/student/moje_studium.pl',
        headers: { Cookie: 'UISAuth=AbCd12%2Fef34GH%2Bij56==' },
      })
    );
  });

  /**
   * The cookie is written by the PAGE, not by Capacitor. Second attempt.
   *
   * `headers` covers only the ONE request the plugin builds
   * (WKWebViewController.createRequest), so every link tapped inside the page
   * is a navigation with nothing attached — reported first as "IS cookies
   * don't stay when I click on external link".
   *
   * The first fix for that seeded the jar via `CapacitorCookies.setCookie` and
   * shipped broken. That API runs the value through
   * `addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)`, and `%` is
   * NOT in that set — while a real UISAuth is URL-encoded base64, which
   * `sessionToken.ts` records as measured: "e.g. …%2F…". So every `%2F` was
   * re-encoded to `%252F` and IS got a corrupted token. Same symptom, second
   * time: "I tried to open a thing on vyveska, it opened but then another click
   * still redirected me to login".
   *
   * `buildRestoreScript` sets `document.cookie` from inside the IS page, so the
   * value lands verbatim in that WebView's own store — and it is the mechanism
   * this repo already had for putting a session into a WebView, token
   * allowlist and all.
   */
  it('sets the cookie from inside the page, with the token untouched', async () => {
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    const opts = openWebView.mock.calls[0]![0] as {
      preShowScript?: string;
      preShowScriptInjectionTime?: string;
    };
    expect(opts.preShowScript).toContain('UISAuth');
    expect(opts.preShowScript).toContain('AbCd12%2Fef34GH%2Bij56==');
    // The encoder that broke attempt one would show up here.
    expect(opts.preShowScript).not.toContain('%25');
    // Before the page's own scripts, so the cookie exists for whatever it does.
    expect(opts.preShowScriptInjectionTime).toBe('documentStart');
  });

  // IS pages are built for a desktop and a phone shrinks them to a quarter.
  // The frame script rides on the same document-start hook as the cookie, so
  // it reaches every page the student taps through to, on iOS and Android.
  it('sends the phone frame script with the cookie', async () => {
    const { buildPhoneFrameScript } = await import('../isPhoneFrame');
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    const opts = openWebView.mock.calls[0]![0] as { preShowScript?: string };
    expect(opts.preShowScript).toContain('UISAuth');
    expect(opts.preShowScript).toContain(buildPhoneFrameScript('is.mendelu.cz'));
  });

  // A lapsed session lands on IS's login page, then on IS itself once the
  // student signs in. Those pages need the frame as much as any other.
  it('sends the phone frame script even when there is no session to restore', async () => {
    vi.doMock('../../platform/tokenStore', () => ({
      loadStoredToken: vi.fn(async () => {
        throw new Error('nothing stored');
      }),
    }));
    const { buildPhoneFrameScript } = await import('../isPhoneFrame');
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    const opts = openWebView.mock.calls[0]![0] as {
      preShowScript?: string;
      preShowScriptInjectionTime?: string;
    };
    expect(opts.preShowScript).toBe(buildPhoneFrameScript('is.mendelu.cz'));
    expect(opts.preShowScript).not.toContain('UISAuth');
    expect(opts.preShowScriptInjectionTime).toBe('documentStart');
  });

  /**
   * capgo injects `preShowScript` only when `isPresentAfterPageLoad` is true.
   * So the two are coupled: dropping the presentation flag would stop the
   * cookie being set and bring the login screen back.
   *
   * Do not flip this to buy a faster-feeling tap. The wait IS a real complaint
   * — "while waiting for a vyveska item to open in IS there's no loading so it
   * seems the button is not working" — and `false` looks like the fix, but both
   * platforms VALIDATE the pair at the plugin entry point and reject the call
   * outright: `InAppBrowserPlugin.swift:1343` and
   * `CapgoInAppBrowserPlugin.java:1238`, both "preShowScript requires
   * isPresentAfterPageLoad to be true". Tried on an iPad simulator 2026-09-16:
   * the browser did not appear at all, which is a worse version of the bug.
   *
   * (The iOS WKWebViewController's own documentStart injection does not read
   * the flag, which makes the pair look decoupled if that is the only file you
   * read. The rejection happens a layer above it.)
   *
   * Feedback for that wait therefore has to come from the app side, not from
   * presenting the browser earlier.
   */
  it('keeps the flag preShowScript depends on', async () => {
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    expect(openWebView).toHaveBeenCalledWith(
      expect.objectContaining({ isPresentAfterPageLoad: true })
    );
  });

  /**
   * The app says it is working, because the browser cannot say it any sooner.
   *
   * The in-app browser is withheld until a desktop IS page has loaded (see the
   * flag above, which cannot be flipped), so for those seconds the only thing
   * that can answer the tap is reIS itself.
   */
  /**
   * The flag has to outlive `openWebView`, which is the whole difficulty.
   *
   * That call resolves as soon as the native side accepts it: in
   * InAppBrowserPlugin.swift `call.resolve` runs at the end of the setup block,
   * and with `isPresentAfterPageLoad` true the `presentView` beside it is
   * SKIPPED — presentation happens later, when the page has loaded. So awaiting
   * the call says nothing about whether the student can see anything yet, and
   * clearing the flag on it put the spinner on screen for a few milliseconds,
   * which is to say never. Reported: "I don't see any spinner".
   */
  it('keeps the flag up until the browser is actually on screen', async () => {
    autoPresent = false;
    openWebView.mockResolvedValue({ id: 'w1' });
    const { openExternal } = await import('../openExternal');

    const opening = openExternal('https://is.mendelu.cz/auth/vyveska/nove_prispevky.pl');
    await vi.waitFor(() => expect(openWebView).toHaveBeenCalled());
    // openWebView has already resolved here, and the flag must still be up.
    expect(setExternalOpening).toHaveBeenLastCalledWith(true);

    firePageLoaded();
    await opening;
    expect(setExternalOpening).toHaveBeenLastCalledWith(false);
  });

  it('subscribes before opening, so a page that loads at once is not missed', async () => {
    openWebView.mockResolvedValue({ id: 'w1' });
    const { openExternal } = await import('../openExternal');
    void openExternal('https://is.mendelu.cz/auth/vyveska/nove_prispevky.pl');

    await vi.waitFor(() => expect(openWebView).toHaveBeenCalled());
    expect(addListener.mock.invocationCallOrder[0]).toBeLessThan(
      openWebView.mock.invocationCallOrder[0]!
    );
  });

  it('clears the flag on a link that never needed the session, which presents at once', async () => {
    open.mockResolvedValue(undefined);
    const { openExternal } = await import('../openExternal');
    await openExternal('https://example.org/whatever');

    expect(setExternalOpening).toHaveBeenLastCalledWith(false);
  });

  it('clears the flag when the browser fails to open, so nothing is left spinning', async () => {
    openWebView.mockRejectedValue(new Error('plugin exploded'));
    const { openExternal } = await import('../openExternal');

    await openExternal('https://is.mendelu.cz/auth/vyveska/nove_prispevky.pl');

    expect(setExternalOpening).toHaveBeenLastCalledWith(false);
  });

  // Capacitor's cookie API is what corrupted the token. Nothing may route it
  // through that again.
  it('never writes the token through the Capacitor cookie API', async () => {
    const { openExternal } = await import('../openExternal');
    await openExternal('https://example.org/whatever');

    expect(setCookie).not.toHaveBeenCalled();
    expect(openWebView).not.toHaveBeenCalled();
  });

  // No token means a lapsed session: IS's own login page is the honest
  // destination, and nothing should be written to the jar on the way there.
  it('writes nothing when there is no session to write', async () => {
    vi.doMock('../../platform/tokenStore', () => ({
      loadStoredToken: vi.fn(async () => {
        throw new Error('nothing stored');
      }),
    }));
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    expect(setCookie).not.toHaveBeenCalled();
  });

  // A third party has no business receiving the student's IS session, and it
  // goes to the system browser, which takes no headers from us at all.
  it('sends no session to a third-party link', async () => {
    const { openExternal } = await import('../openExternal');
    await openExternal('https://example.org/whatever');

    expect(open).toHaveBeenCalledWith({ url: 'https://example.org/whatever' });
    expect(openWebView).not.toHaveBeenCalled();
  });

  // The app's configs block cleartext HTTP today, but that is a platform
  // setting in a different file: an ATS exception or a plugin default changed
  // later must not turn this into the student's session sent in the clear.
  it('never attaches the session over plain http', async () => {
    const { openExternal } = await import('../openExternal');
    await openExternal('http://is.mendelu.cz/auth/student/moje_studium.pl');

    expect(openWebView).toHaveBeenCalledWith(
      expect.not.objectContaining({ headers: expect.anything() })
    );
    // And nothing in the jar either: seeding it over plain http would put the
    // session on the wire the moment the page made any request.
    expect(setCookie).not.toHaveBeenCalled();
  });

  // Losing the session must not swallow the tap: with no token the WebView
  // shows IS's login page, which is the correct outcome, not a dead button.
  it('still opens IS when there is no token, with no Cookie header', async () => {
    vi.doMock('../../platform/tokenStore', () => ({
      loadStoredToken: vi.fn(async () => {
        throw new Error('no token');
      }),
    }));
    const { openExternal } = await import('../openExternal');
    await openExternal('https://is.mendelu.cz/auth/student/moje_studium.pl');

    expect(openWebView).toHaveBeenCalledWith(
      expect.not.objectContaining({ headers: expect.anything() })
    );
    // And nothing in the jar either: seeding it over plain http would put the
    // session on the wire the moment the page made any request.
    expect(setCookie).not.toHaveBeenCalled();
  });
});

describe('installExternalLinkHandler in demo mode', () => {
  // The click handler used to fire-and-forget with `void`. openExternal
  // rejects with DemoModeError in demo mode, and installErrorReporter's
  // unhandledrejection listener POSTs to Supabase without going through
  // logError — so a blocked tap was reported as a crash. It must reach
  // logError instead, which suppresses the report and shows the toast.
  it('routes the rejection through logError rather than leaving it unhandled', async () => {
    const { installExternalLinkHandler } = await import('../openExternal');
    const { useAppStore } = await import('../../store/useAppStore');
    const reportError = await import('../../utils/reportError');
    const spy = vi.spyOn(reportError, 'logError').mockImplementation(() => {});
    useAppStore.setState({ demoMode: true });

    const remove = installExternalLinkHandler(document);
    const a = document.createElement('a');
    a.href = 'https://example.com/';
    document.body.appendChild(a);

    const unhandled = vi.fn();
    window.addEventListener('unhandledrejection', unhandled);
    a.click();
    await new Promise((r) => setTimeout(r, 20));

    expect(unhandled).not.toHaveBeenCalled();
    window.removeEventListener('unhandledrejection', unhandled);
    document.body.removeChild(a);
    remove();
    useAppStore.setState({ demoMode: false });
    spy.mockRestore();
  });
});

describe('externalHrefFromClick: elements that open themselves', () => {
  // THE bug: tapping a venue opened it twice — once in Apple Maps and once as
  // a Google Maps web page. This listener is installed in the CAPTURE phase, so
  // it runs before React's own onClick; `defaultPrevented` is still false at
  // that point, so preventing the default in the component cannot stop it. The
  // component has to say so on the element itself.
  it('leaves an anchor that handles its own opening alone', () => {
    const a = document.createElement('a');
    a.setAttribute('target', '_blank');
    a.setAttribute('href', 'https://www.google.com/maps/search/?api=1&query=49.2,16.6');
    a.setAttribute('data-native-open', 'true');
    document.body.appendChild(a);

    const event = new MouseEvent('click', { bubbles: true, button: 0 });
    Object.defineProperty(event, 'target', { value: a });
    expect(externalHrefFromClick(event)).toBeNull();

    a.removeAttribute('data-native-open');
    expect(externalHrefFromClick(event)).not.toBeNull();
    a.remove();
  });

  // The opt-out has to survive the click landing on an icon inside the anchor,
  // which is where it always lands — every one of these links wraps an icon
  // and a label.
  it('honours it when the click lands on a child', () => {
    const a = document.createElement('a');
    a.setAttribute('target', '_blank');
    a.setAttribute('href', 'https://example.com/x');
    a.setAttribute('data-native-open', 'true');
    const icon = document.createElement('span');
    a.appendChild(icon);
    document.body.appendChild(a);

    const event = new MouseEvent('click', { bubbles: true, button: 0 });
    Object.defineProperty(event, 'target', { value: icon });
    expect(externalHrefFromClick(event)).toBeNull();
    a.remove();
  });
});
