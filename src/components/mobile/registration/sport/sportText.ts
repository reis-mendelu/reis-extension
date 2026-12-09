import { csaCreditCode, csaSportByCode, type CsaSport } from '../../../../data/csaSports';
import { sportCost, sportCreditLabel } from '../../../../services/registration/sportRules';
import type { SportView } from './useSportView';

type T = (key: string, params?: Record<string, string | number>) => string;

/** "1 kredit", "0 kreditů", Posilovna's "bez kreditu". */
export function creditText(t: T, code: string, view: SportView): string {
  const label = sportCreditLabel(code, view.sem);
  if (label === 'credit') return t('registrationSport.withCredit');
  if (label === 'never') return t('registrationSport.never');
  if (label === 'unknown') return t('registrationSport.creditUnknown');
  return t('registrationSport.zero');
}

/** A row's second line: code, credit, and what is not obvious (a fee, a venue). */
export function sportLine(t: T, s: CsaSport, view: SportView): string {
  const parts = [s.code, creditText(t, s.code, view)];
  const cost = sportCost(s.code, view.sem);
  if (cost.kind === 'gym') parts.push(t('registrationSport.costGym'));
  else if (cost.kind === 'paid') parts.push(t('registrationSport.costPaid'));
  if (s.venue) parts.push(t(`registrationSport.place.${s.venue}`));
  return parts.join(' · ');
}

/** The free-sports badge: "zdarma ještě 2 ze 3", or the rule without a count. */
export function freeText(t: T, view: SportView): string {
  if (view.freeLeft === null || view.freeOf === null) {
    return view.freeOf === null
      ? t('registrationSport.freeUnknownAny')
      : t('registrationSport.freeUnknown', { of: view.freeOf });
  }
  if (view.freeLeft === 0) return t('registrationSport.freeNone');
  return view.freeLeft === view.freeOf
    ? t('registrationSport.freeLeft', { left: view.freeLeft, of: view.freeOf })
    : t('registrationSport.freeLeftSome', { left: view.freeLeft, of: view.freeOf });
}

/** The sport rule for the student's study, or both when the degree is unknown. */
export function ruleText(t: T, view: SportView): string {
  if (view.sem.degree === 'bc') return t('registrationSport.ruleBc');
  if (view.sem.degree === 'nmgr') return t('registrationSport.ruleNmgr');
  return t('registrationSport.ruleAny');
}

/** "Plavání teď v IS nenašel", with the credit's own name for KRED/KRED2. */
export function notFoundText(t: T, code: string): string {
  const credit = csaCreditCode(code);
  const name =
    csaSportByCode(code)?.name ?? (credit ? t(`registrationSport.creditName.${credit}`) : code);
  return t('registrationSport.notFound', { name });
}

/** The bottom bar's second line: free sports and credits so far. */
export function barText(t: T, view: SportView): string {
  const free = freeText(t, view);
  if (!view.creditsKnown) return free;
  return `${free} · ${t('registrationSport.barCredits', { used: view.creditsUsed })}`;
}
