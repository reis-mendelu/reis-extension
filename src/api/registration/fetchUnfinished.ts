import { fetchWithAuth } from '../client';
import { schoolOrigin } from '../../utils/school';
import { parseUnfinished, type UnfinishedSubject } from './parseUnfinished';

/**
 * The extension's read of IS's Neukončené předměty: a GET of registrace.pl,
 * the page the phone reads daily for Registrace (registration.ts). Kept apart
 * from registration.ts so the content script takes only this parser. Read
 * only: nothing here posts.
 */
export async function fetchUnfinished(studium: string): Promise<UnfinishedSubject[]> {
  const url = `${schoolOrigin()}/auth/student/registrace.pl?studium=${encodeURIComponent(studium)};lang=cz`;
  const res = await fetchWithAuth(url, { method: 'GET' });
  return parseUnfinished(await res.text());
}
