import { useMemo } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { useStudyPlan } from '../../../hooks/useStudyPlan';
import {
  computeNeeds,
  stillMissing,
  type GroupNeed,
} from '../../../services/registration/requirements';
import { isTime, pickOpensAt } from '../../../services/registration/opensAt';
import { isClock } from '../../../services/registration/registrationSender';
import { specializaceOf } from '../../../services/registration/subPlan';
import { registrationPhase } from '../../../services/registration/registrationPhase';
import { homeFaculty } from '../../../services/registration/homeFaculty';
import { chooseBanner } from './chooseBanner';

/** What Registrace draws, derived from the slice (no fetching here). */
export function useRegistrationView() {
  const r = useAppStore((s) => s.registration);
  // Subscribed for the once-a-second pulse that moves the countdown.
  useAppStore((s) => s.now);
  const studyPlan = useStudyPlan();
  const now = isClock(r.clockOffset);
  const windows = useMemo(() => r.page?.windows ?? [], [r.page]);
  const arch = useMemo(() => r.page?.arch ?? [], [r.page]);

  const needs: GroupNeed[] | null = useMemo(
    () => (r.plan ? computeNeeds(r.plan, arch, r.picks, studyPlan) : null),
    [r.plan, arch, r.picks, studyPlan]
  );

  const nextPickAt = useMemo(() => {
    const times = r.picks
      .filter((p) => !r.send.unsent.includes(p.code))
      .map((p) => pickOpensAt(p, windows, now))
      .filter((t): t is number => t !== null && t > now);
    return times.length ? Math.min(...times) : null;
  }, [r.picks, r.send.unsent, windows, now]);

  const banner = chooseBanner(r, now, nextPickAt);
  const specializace = specializaceOf(r.plan?.subPlans ?? []);

  const missing = needs ? stillMissing(needs) : [];
  const semesterCredits =
    arch.reduce((n, a) => n + a.credits, 0) + r.picks.reduce((n, p) => n + p.credits, 0);
  const home = homeFaculty(r);
  const opened = home
    ? windows.some((w) => w.faculty === home && w.open)
    : windows.some((w) => w.open);
  const phase = registrationPhase({
    sending: r.send.phase === 'sending',
    unsent: r.send.phase === 'unsent',
    refused: r.refused.length,
    added: r.added.length,
    due: r.picks.filter((p) => {
      if (r.send.unsent.includes(p.code)) return false;
      const at = pickOpensAt(p, windows, now);
      return at !== null && at <= now;
    }).length,
    nextPickAt,
    now,
    missing: needs ? missing.length : null,
    choice: r.choice,
    editingSince: r.choice === 'editing' ? r.choiceAt : null,
    arch: arch.length,
    archChosen: arch.filter((a) => !a.required).length,
    opened,
  });
  const lastEnd = windows.map((w) => w.end).sort((a, b) => (isTime(b) ?? 0) - (isTime(a) ?? 0))[0];

  return {
    r,
    now,
    windows,
    arch,
    needs,
    missing,
    banner,
    semesterCredits,
    lastEnd,
    studyPlan,
    nextPickAt,
    specializace,
    phase,
  };
}
