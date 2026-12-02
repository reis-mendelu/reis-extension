import type { IsPageId } from '../../types/messages/base';
import { preparePage, type PreparedPage, type PrepareResult } from './preparePage';

/**
 * Every page reIS reads for a school, in the order the whole-school send
 * offers them (UIS spec §5.1): the five core screens, the two pages that say
 * who is signed in, and one subject folder when there is one.
 */
export const SCHOOL_PAGES: IsPageId[] = [
  'schedule',
  'exams',
  'subjects',
  'studyPlan',
  'odevzdavarny',
  'portal',
  'identity',
  'files',
];

/** The server's cap on the pages of one report (the report RPC refuses more). */
export const MAX_SCHOOL_GZ_BYTES = 8 * 1024 * 1024;

type Failure = Extract<PrepareResult, { ok: false }>['reason'];

export type SchoolPagesResult =
  { ok: true; prepared: PreparedPage[] } | { ok: false; reason: Failure | 'none' };

const b64Bytes = (b64: string) => Math.floor((b64.length * 3) / 4);

/**
 * Prepares the pages one after another (never ten requests at once against a
 * school's IS), skipping a page that cannot be had, and stopping at the
 * first answer that makes the rest pointless: a lapsed session or no identity
 * to clean with. Sends nothing.
 */
export async function prepareSchoolPages(
  folderUrl: string | undefined,
  onProgress: (done: number, total: number) => void,
  /** False once the sheet was closed or reopened: no further request is made. */
  live: () => boolean = () => true
): Promise<SchoolPagesResult> {
  const pages = SCHOOL_PAGES.filter((p) => p !== 'files' || folderUrl);
  const prepared: PreparedPage[] = [];
  let total = 0;
  for (const [i, page] of pages.entries()) {
    if (!live()) return { ok: false, reason: 'none' };
    onProgress(i, pages.length);
    const r = await preparePage(page, page === 'files' ? folderUrl : undefined);
    if (!r.ok) {
      if (r.reason === 'signedOut' || r.reason === 'noIdentity' || r.reason === 'unsupported') {
        return { ok: false, reason: r.reason };
      }
      continue;
    }
    const size = b64Bytes(r.prepared.gzipBase64);
    if (total + size > MAX_SCHOOL_GZ_BYTES) continue;
    total += size;
    prepared.push(r.prepared);
  }
  onProgress(pages.length, pages.length);
  return prepared.length > 0 ? { ok: true, prepared } : { ok: false, reason: 'none' };
}
