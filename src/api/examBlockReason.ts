import { fetchWithAuth } from './client';
import { parseBlockReasonPage } from '../utils/parsers/exams/blockReasonParser';

/**
 * Read IS's "Zobrazit důvod" page for one term: the sentences saying why the
 * student cannot sign up for it. One GET of the link the exam list itself
 * carries (`ExamTerm.blockReasonUrl`); nothing is sent to IS beyond opening it.
 *
 * Always asked in Czech: reIS sorts the sentences by their Czech wording
 * (utils/exams/blockReasons), and the merged exam list may hold the English
 * page's link.
 *
 * Throws when the page has no reason table (an expired session answers with
 * the login page), so the caller never keeps "no reason" as an answer.
 */
export async function fetchBlockReasons(blockReasonUrl: string): Promise<string[]> {
  const url = blockReasonUrl.replace(/([;?&])lang=en\b/, '$1lang=cz');
  const res = await fetchWithAuth(url);
  const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
  const reasons = parseBlockReasonPage(doc);
  if (!reasons) throw new Error('zobraz_duvod page had no reason table (likely auth redirect)');
  return reasons;
}
