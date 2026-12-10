import { useMemo } from 'react';
import { useAppStore } from '../../../../store/useAppStore';
import { csaSportByCode, sportsOffered, type CsaSport } from '../../../../data/csaSports';
import {
  creditPlan,
  freeSportsLeft,
  FREE_SPORTS,
  MAX_SPORT_CREDITS,
  sportWithoutCredit,
} from '../../../../services/registration/sportRules';
import {
  registrationPeriod,
  semesterOfPeriod,
  sportSemesterOf,
} from '../../../../services/registration/sportSemester';

/** What the Sport screens draw, derived from the store (no fetching here). */
export function useSportView() {
  const registration = useAppStore((s) => s.registration);
  const registrationSport = useAppStore((s) => s.registrationSport);
  const studyPlanDual = useAppStore((s) => s.studyPlanDual);
  const language = useAppStore((s) => s.language);
  const userProgramme = useAppStore((s) => s.userProgramme);

  return useMemo(() => {
    const sem = sportSemesterOf({
      registration,
      registrationSport,
      studyPlanDual,
      language,
      userProgramme,
    });
    const period = registrationPeriod({ registration });
    const semester = semesterOfPeriod(period);
    const offered = semester ? sportsOffered(semester) : sportsOffered('LS');
    const archCodes = new Set(sem.arch);
    const pickCodes = new Set(sem.picks);
    const isMine = (s: CsaSport) => archCodes.has(s.code) || pickCodes.has(s.code);
    // Picked first in the order picked, then the ones IS already has.
    const mine = [...sem.picks, ...sem.arch]
      .map((c) => csaSportByCode(c))
      .filter((s): s is CsaSport => !!s);
    const plan = creditPlan(sem);
    const firstCarryingPick = sem.picks.find((c) => csaSportByCode(c)?.carriesCredit) ?? null;
    // The credit the student turned down with "Bez kreditu", to offer it back.
    const declined = sem.creditOptOut ? creditPlan({ ...sem, creditOptOut: false }).credit : null;
    // A picked sport whose credit did not come along (IS did not find it then).
    const missing = !plan.present && firstCarryingPick ? plan.credit : null;
    // One KRED in both the study plan and this period's arch is one credit.
    const creditsUsed = new Set([
      ...(sem.history?.creditsTaken ?? []),
      ...(plan.present && plan.credit ? [plan.credit] : []),
    ]).size;
    return {
      sem,
      period,
      offered,
      rest: offered.filter((s) => !isMine(s)),
      mine,
      inArch: (code: string) => archCodes.has(code),
      sending: (code: string) =>
        registration.send.phase === 'sending' && registration.send.codes.includes(code),
      plan,
      firstCarryingPick,
      declined,
      missing,
      freeLeft: freeSportsLeft(sem),
      freeOf: sem.degree ? FREE_SPORTS[sem.degree] : null,
      creditsUsed: Math.min(creditsUsed, MAX_SPORT_CREDITS),
      creditsKnown: sem.history !== null,
      // A credit is promised only when IS's plan shows one is still free.
      creditFree: sem.history !== null && creditsUsed < MAX_SPORT_CREDITS,
      // Until "Bez kreditu" is read, a warning could contradict the student's choice.
      warning: registrationSport.optOutLoaded ? sportWithoutCredit(sem) : null,
      resolving: registrationSport.resolving,
      notFound: registrationSport.notFound,
    };
  }, [registration, registrationSport, studyPlanDual, language, userProgramme]);
}

export type SportView = ReturnType<typeof useSportView>;
