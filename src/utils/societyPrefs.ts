import type { Society } from '../types/events';
import { audienceOf, canSee, isReisOwn, type Viewer } from './eventAudience';
import { isPartner } from './partnerAudience';

/**
 * What a student chose for one society (RE-010, Elijah 8 Dec; adding one,
 * Dominik 9 Dec):
 * - `all`: its events in the calendar and in Novinky;
 * - `calendar`: in the calendar only, no Novinky row and so no notification;
 * - `hidden`: neither.
 * The map reads none of this: it shows every society (RE-008, `canSeeOnMap`).
 */
export type SocietyPref = 'all' | 'calendar' | 'hidden';

/** Only the choices that differ from a society's default are stored. */
export type SocietyPrefs = Record<string, SocietyPref>;

/**
 * "My society" without a choice: the student's own faculty's society, ESN for
 * an Erasmus student, a university-wide society for everyone. The same reading
 * of the audience as `canSee`, at the level of the society rather than one
 * event, so a Czech student's calendar no longer carries ESN's public events
 * (RE-008: "only the societies the student follows or belongs to").
 */
function isOwnSociety(society: Society | undefined, viewer: Viewer): boolean {
  if (viewer.exchange) return society?.id === 'esn';
  const audience = audienceOf(society);
  if (audience === 'everyone') return true;
  if (audience === 'erasmus') return viewer.erasmus;
  // Not known yet (first launch before IS data): as `canSee`, show rather than guess.
  return viewer.facultyKey === null || viewer.facultyKey === audience;
}

/**
 * Whether this society takes a choice at all: not a partner, not reIS itself,
 * and not the university (`mendelu`, the school's own events, "Od spolků a
 * MENDELU"), which every student keeps.
 */
function choosable(societyId: string, societies: Record<string, Society>): boolean {
  const society = societies[societyId];
  return !!society && !isReisOwn(societyId) && societyId !== 'mendelu' && !isPartner(society);
}

/** A society's state for this student; null when it takes no choice. */
export function societyStateOf(
  societyId: string,
  societies: Record<string, Society>,
  viewer: Viewer,
  prefs: SocietyPrefs
): SocietyPref | null {
  if (!choosable(societyId, societies)) return null;
  return prefs[societyId] ?? (isOwnSociety(societies[societyId], viewer) ? 'all' : 'hidden');
}

/**
 * One event, for the calendar and Novinky. Partners, reIS's own rows and a
 * society nobody can name keep the audience rule (`canSee`): no choice
 * reaches them. An own society's event still has to pass `canSee`, which is
 * what keeps a faculty's restricted event to that faculty.
 */
export function societyPrefFor(
  event: { societyId: string; subscribersOnly?: boolean },
  societies: Record<string, Society>,
  viewer: Viewer,
  prefs: SocietyPrefs
): SocietyPref {
  const state = societyStateOf(event.societyId, societies, viewer, prefs);
  if (state === null) return canSee(event, societies, viewer) ? 'all' : 'hidden';
  if (event.societyId in prefs) return state;
  return state !== 'hidden' && canSee(event, societies, viewer) ? state : 'hidden';
}

export const inCalendar = (p: SocietyPref) => p !== 'hidden';
export const inNovinky = (p: SocietyPref) => p === 'all';

/** The calendar's events: "my societies" (RE-008), Den's strip, Týden's emoji, the week header. */
export function inMyCalendar<T extends { societyId: string; subscribersOnly?: boolean }>(
  events: T[],
  societies: Record<string, Society>,
  viewer: Viewer,
  prefs: SocietyPrefs
): T[] {
  return events.filter((e) => inCalendar(societyPrefFor(e, societies, viewer, prefs)));
}
/** The prefs after one choice, forgetting a choice that equals the default. */
export function nextPrefs(
  prefs: SocietyPrefs,
  societyId: string,
  pref: SocietyPref,
  societies: Record<string, Society>,
  viewer: Viewer
): SocietyPrefs {
  const rest = Object.fromEntries(Object.entries(prefs).filter(([id]) => id !== societyId));
  const fallback = societyStateOf(societyId, societies, viewer, {});
  return fallback === pref ? rest : { ...rest, [societyId]: pref };
}

/**
 * Nastavení's "Spolky v kalendáři": the societies in the student's calendar,
 * and those they hid so they can bring them back. One they never chose stays
 * on the map, where it is found (the note under the list says so).
 */
export function settingsSocieties(
  societies: Record<string, Society>,
  viewer: Viewer,
  prefs: SocietyPrefs
): { society: Society; state: SocietyPref }[] {
  return Object.values(societies)
    .filter((society) => society.isActive)
    .map((society) => ({ society, state: societyStateOf(society.id, societies, viewer, prefs) }))
    .filter(
      (r): r is { society: Society; state: SocietyPref } =>
        r.state !== null && (r.state !== 'hidden' || prefs[r.society.id] === 'hidden')
    )
    .sort((a, b) => a.society.name.localeCompare(b.society.name, 'cs'));
}
