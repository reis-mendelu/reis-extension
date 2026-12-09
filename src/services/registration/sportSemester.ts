import type { CsaSemester } from '../../data/csaSports';
import type { AppState } from '../../store/types';
import { csaCreditCode } from '../../data/csaSports';
import { degreeOf, sportHistoryFromPlan, type SportSemester } from './sportRules';

/** The part of the store the sport rules are read from. */
export type SportSource = Pick<
  AppState,
  'registration' | 'registrationSport' | 'studyPlanDual' | 'language' | 'userProgramme'
>;

/** IS's period of the registration ("LS 2026/2027"), from the window tables. */
export function registrationPeriod(s: Pick<AppState, 'registration'>): string {
  return s.registration.page?.windows[0]?.period ?? '';
}

/** Winter or summer, from IS's period; null while unknown. */
export function semesterOfPeriod(period: string): CsaSemester | null {
  if (/^(LS|SS)\b/.test(period)) return 'LS';
  if (/^(ZS|WS)\b/.test(period)) return 'ZS';
  return null;
}

/** "Bez kreditu" is remembered per study and semester being registered. */
export function optOutKey(s: Pick<AppState, 'registration'>): string {
  return `${s.registration.studium ?? ''}:${registrationPeriod(s)}`;
}

/** Everything the sport rules need, from the store: no fetching. */
export function sportSemesterOf(s: SportSource): SportSemester {
  const plan = s.studyPlanDual?.[s.language === 'en' ? 'en' : 'cz'] ?? null;
  return {
    degree: degreeOf(s.userProgramme) ?? degreeOf(plan?.title),
    history: sportHistoryFromPlan(plan),
    arch: (s.registration.page?.arch ?? []).map((a) => a.code),
    picks: s.registration.picks.map((p) => p.code),
    creditOptOut: s.registrationSport.optOut.includes(optOutKey(s)),
    creditAfter: s.registration.picks.find((p) => csaCreditCode(p.code))?.after ?? null,
  };
}
