import { fetchWithAuth } from '../client';
import { schoolOrigin } from '../../utils/school';
import { parseRegistrationPage } from './parsePage';
import { parseUnfinished } from './parseUnfinished';
import { parsePlanGroups } from './parsePlan';
import { parseSearchResults } from './parseSearch';
import type { PlanGroups, RegSubject, RegistrationPage } from './types';

// Reads of registrace.pl. Nothing here adds or removes anything: the write
// actions are in registrationWrite.ts, as with examSwap.ts. Always lang=cz
// (decision 15): lang=en changes both the messages and the arch headers.

export interface RegistrationContext {
  studium: string;
  /** The last predane_obdobi IS handed back; '' before any POST, as IS's own form sends it. */
  predaneObdobi: string;
}

export const REGISTRATION_PATH = '/auth/student/registrace.pl';

export function registrationUrl(studium: string): string {
  return `${schoolOrigin()}${REGISTRATION_PATH}?studium=${encodeURIComponent(studium)};lang=cz`;
}

/** The student's study plan in IS ("Plán v IS", mockup P1e). */
export function studyPlanUrl(studium: string): string {
  return `${schoolOrigin()}/auth/studijni/studijni_povinnosti.pl?studium=${encodeURIComponent(studium)};lang=cz`;
}

export interface Timed<T> {
  value: T;
  /** IS's Date header and the request's midpoint, for the clock (null when absent). */
  serverDate: number | null;
  midpoint: number;
}

async function timed(url: string, init: RequestInit): Promise<Timed<string>> {
  const t0 = Date.now();
  const res = await fetchWithAuth(url, init);
  const text = await res.text();
  const t1 = Date.now();
  const date = res.headers.get('Date');
  const parsed = date ? new Date(date).getTime() : NaN;
  return {
    value: text,
    serverDate: Number.isFinite(parsed) ? parsed : null,
    midpoint: t0 + (t1 - t0) / 2,
  };
}

/** The base fields of every POST, in IS's own order. */
export function baseFields(ctx: RegistrationContext): Array<[string, string]> {
  return [
    ['lang', 'cz'],
    ['_pzu', '1'],
    ['studium', ctx.studium],
    ['predane_obdobi', ctx.predaneObdobi],
  ];
}

export async function postRegistration(
  ctx: RegistrationContext,
  extra: Array<[string, string]>
): Promise<Timed<string>> {
  const body = new URLSearchParams([...baseFields(ctx), ...extra]);
  return timed(`${schoolOrigin()}${REGISTRATION_PATH}`, {
    method: 'POST',
    body: body.toString(),
  });
}

export async function fetchRegistrationPage(studium: string): Promise<Timed<RegistrationPage>> {
  const res = await timed(registrationUrl(studium), { method: 'GET' });
  return {
    ...res,
    value: { ...parseRegistrationPage(res.value), unfinished: parseUnfinished(res.value) },
  };
}

/** IS's "Zobrazit studijní plán": the plan's groups for the semester being registered. */
export async function fetchPlanGroups(
  ctx: RegistrationContext
): Promise<{ plan: PlanGroups; page: RegistrationPage }> {
  const res = await postRegistration(ctx, [['_zobraz_plan', 'Zobrazit studijní plán']]);
  return { plan: parsePlanGroups(res.value), page: parseRegistrationPage(res.value) };
}

/** Search the whole university (`_mezifakultni_zapis=1`), as the design asks. */
export async function searchRegistration(
  ctx: RegistrationContext,
  text: string
): Promise<{ results: RegSubject[]; page: RegistrationPage }> {
  const res = await postRegistration(ctx, [
    ['_predm_vzorek', text],
    ['_predm_dohledat', 'Dohledat'],
    ['_mezifakultni_zapis', '1'],
  ]);
  return { results: parseSearchResults(res.value), page: parseRegistrationPage(res.value) };
}
