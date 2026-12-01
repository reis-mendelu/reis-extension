import { fetchViaProxy, isInIframe } from './proxyClient';
import { getPlatform } from '../platform';
import { fetchViaCapacitor } from './capacitorTransport';
import { buildCapacitorRequestOptions } from './capacitorRequest';
import { loadStoredToken } from '../platform/tokenStore';
import { DemoModeError, isDemoMode } from '../errors/demoMode';
import { base64ToBytes } from '../services/eduroam/base64';
import { schoolOrigin } from '../utils/school';

/**
 * The installed school's IS (utils/school.ts). A module constant, so the entry
 * point installs the school before this module is evaluated.
 */
export const BASE_URL = schoolOrigin();

export const DEFAULT_HEADERS: Record<string, string> = {
  accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
  'accept-language': 'cs,en;q=0.9,en-GB;q=0.8,en-US;q=0.7',
  'cache-control': 'max-age=0',
  'content-type': 'application/x-www-form-urlencoded',
  'sec-ch-ua': '"Microsoft Edge";v="141", "Not?A_Brand";v="8", "Chromium";v="141"',
  'sec-ch-ua-mobile': '?1',
  'sec-ch-ua-platform': '"Android"',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'same-origin',
  'sec-fetch-user': '?1',
  'upgrade-insecure-requests': '1',
};

/**
 * Fetch with authentication, automatically routes through proxy when in iframe.
 *
 * - Content Script context: Direct fetch with cookies
 * - Iframe context: Proxied through content script via postMessage
 */
export async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  // One guard rather than one per call site. Every IS request on every
  // platform funnels through here, so demo mode cannot leak a request by
  // someone forgetting a check — the pattern installExternalLinkHandler
  // already uses for the same reason.
  if (isDemoMode()) throw new DemoModeError();

  const headers = { ...DEFAULT_HEADERS, ...(options.headers as Record<string, string>) };

  // Capacitor: IS denies CORS to every origin, so a browser fetch from the
  // app's own origin cannot reach it. CapacitorHttp runs natively, where CORS
  // does not apply. Imported lazily so the extension bundle never pulls in
  // @capacitor/*.
  if (getPlatform().kind === 'capacitor') {
    const { Capacitor, CapacitorHttp, CapacitorCookies } = await import('@capacitor/core');
    const token = await loadStoredToken();
    return fetchViaCapacitor(
      url,
      token,
      {
        platform: Capacitor.getPlatform() as 'ios' | 'android' | 'web',
        setCookie: (o) => CapacitorCookies.setCookie(o),
        httpGet: (o) => CapacitorHttp.get(o),
        httpPost: (o) => CapacitorHttp.post(o),
      },
      // Built by an exported pure function rather than inline, so the rules it
      // encodes are pinned by tests. This branch cannot be unit-tested directly
      // (it needs @capacitor/core mocked, which this repo does not do), so
      // inline the options and deleting `method`/`body` puts a POST back on the
      // wire as a bodyless GET with a fully green suite.
      buildCapacitorRequestOptions(options)
    );
  }

  // If we're in an iframe, use the proxy client
  if (isInIframe()) {
    const text = await fetchViaProxy(url, {
      method: options.method as string | undefined,
      headers,
      body: options.body as string | undefined,
    });

    // Create a Response-like object from the text
    return new Response(text, {
      status: 200,
      statusText: 'OK',
      headers: new Headers({ 'Content-Type': 'text/html' }),
    });
  }

  // Direct fetch in content script context
  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
    mode: 'cors',
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      window.location.href = 'https://is.mendelu.cz/system/login.pl?lang=cz';
      throw new Error('Authentication required');
    }
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response;
}

/**
 * Fetch an authenticated IS resource as raw bytes.
 *
 * A sibling of fetchWithAuth rather than an option on it: fetchWithAuth imposes
 * DEFAULT_HEADERS (`accept: text/html…`, a form-urlencoded content-type), which
 * are wrong to send when asking for a `.p12` — and adding them would change what
 * the extension puts on the wire today. One function, two contracts.
 *
 * The `logout.pl` auth check is deliberately NOT applied here: binary cannot
 * carry that marker, so the check would report a fake expired session. Expiry is
 * detected the way fetchIsBinary detects it — 401/403, or an UNAUTHENTICATED
 * HTML body where a file was expected. Any other non-2xx is a plain error, so a
 * transient IS outage is never dressed up as a lapsed session.
 */
export async function fetchAuthedBytes(url: string): Promise<Uint8Array> {
  // Same guard as fetchWithAuth, first statement so no request can escape:
  // this is a second, separate authenticated path to is.mendelu.cz (the
  // eduroam cert flow calls it directly for the root cert and the user-p12),
  // so fetchWithAuth's own guard does not cover it.
  if (isDemoMode()) throw new DemoModeError();

  if (getPlatform().kind === 'capacitor') {
    const { fetchIsBinary, toBytes } = await import('./capacitorBinary');
    const { Capacitor, CapacitorHttp, CapacitorCookies } = await import('@capacitor/core');
    const token = await loadStoredToken();
    return toBytes(
      await fetchIsBinary(url, token, {
        platform: Capacitor.getPlatform() as 'ios' | 'android' | 'web',
        setCookie: (o) => CapacitorCookies.setCookie(o),
        httpGet: (o) => CapacitorHttp.get(o),
      })
    );
  }

  // Extension iframe: first-party through the content script, like every other
  // IS request. The iframe is chrome-extension://, cross-site to IS, so a direct
  // fetch from it carries UISAuth only where the browser allows third-party
  // cookies — Brave or Chrome with them blocked got 403 on the eduroam files.
  if (isInIframe()) {
    return base64ToBytes(await fetchViaProxy(url, { responseType: 'bytes' }));
  }

  // Content script / dev webapp: a direct credentialed fetch, no DEFAULT_HEADERS.
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  // Lowercased because `Headers` normalises header NAMES but not VALUES — a
  // `Content-Type: Text/Html` would otherwise slip past and be written to disk
  // as a certificate.
  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  if (contentType.includes('text/html')) {
    throw new Error('Expected file bytes, got HTML (session expired?)');
  }
  return new Uint8Array(await res.arrayBuffer());
}
