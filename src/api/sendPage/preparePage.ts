import { fetchWithAuth } from '../client';
import { getUserId } from '../user';
import { isLoginForm } from '../isPage';
import { getUserParams } from '../../utils/userParams';
import { logError } from '../../utils/reportError';
import { cleanIsPage, type Removed } from '../../utils/sendPage/cleanIsPage';
import { isPageRequest } from '../../utils/sendPage/isPages';
import type { IsPageId } from '../../types/messages/base';
import { gzipBase64, MAX_PAGE_TEXT_BYTES } from './gzip';

/** The server's cap on one compressed page (the report RPC refuses a larger one). */
export const MAX_PAGE_GZ_BYTES = 2 * 1024 * 1024;

export interface PreparedPage {
  page: IsPageId;
  /** The cleaned page, exactly what is sent (gzipped). */
  html: string;
  /** Size of the cleaned page, uncompressed, for the consent text. */
  bytes: number;
  removed: Removed;
  gzipBase64: string;
}

export type PrepareResult =
  | { ok: true; prepared: PreparedPage }
  | { ok: false; reason: 'signedOut' | 'failed' | 'tooLarge' | 'unsupported' | 'noIdentity' };

/**
 * Fetches the IS page behind a screen again with the student's own session (the
 * content script's proxy in the extension, the phone's transport on native, as
 * sync does), cleans it on the device and compresses it. Sends nothing: the
 * student sees the result and decides (UIS spec §5.2–5.4).
 */
export async function preparePage(page: IsPageId, folderUrl?: string): Promise<PrepareResult> {
  try {
    const params = await getUserParams();
    // Without the student's name and number the cleaning could not replace
    // them, and the page would leave with both in it: refuse rather than guess.
    if (!params?.studium) return { ok: false, reason: 'failed' };
    if (!params.fullName?.trim() || !params.studentId?.trim()) {
      return { ok: false, reason: 'noIdentity' };
    }
    const request = isPageRequest(page, {
      studium: params.studium,
      obdobi: params.obdobi,
      userId: page === 'schedule' ? params.studentId || (await getUserId()) : null,
      folderUrl,
    });
    if (!request) return { ok: false, reason: 'failed' };
    // A string body with its type said out loud: in the extension this request
    // crosses postMessage to the content script, and URLSearchParams cannot be
    // cloned (the sync's own POST never crosses it: it runs in the content script).
    const res = await fetchWithAuth(request.url, {
      method: request.method,
      ...(request.body
        ? {
            body: request.body.toString(),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          }
        : {}),
    });
    if (!res.ok) return { ok: false, reason: 'failed' };
    const raw = await res.text();
    if (isLoginForm(raw)) return { ok: false, reason: 'signedOut' };
    const { html, removed } = cleanIsPage(raw, params);
    if (html.length > MAX_PAGE_TEXT_BYTES) return { ok: false, reason: 'tooLarge' };
    const gz = await gzipBase64(html);
    if (!gz) return { ok: false, reason: 'unsupported' };
    if (gz.bytes > MAX_PAGE_GZ_BYTES) return { ok: false, reason: 'tooLarge' };
    return {
      ok: true,
      prepared: {
        page,
        html,
        bytes: new TextEncoder().encode(html).length,
        removed,
        gzipBase64: gz.base64,
      },
    };
  } catch (err) {
    // The phone's transport says a lapsed session this way (capacitorTransport).
    if ((err as { sessionExpired?: boolean } | null)?.sessionExpired) {
      return { ok: false, reason: 'signedOut' };
    }
    logError('Api.preparePage', err, { page });
    return { ok: false, reason: 'failed' };
  }
}
