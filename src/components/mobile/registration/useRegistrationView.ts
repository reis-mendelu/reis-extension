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
import { specializaceOf, zameraniApplies } from '../../../services/registration/subPlan';
import { zameraniCards } from '../../../services/registration/zameraniCards';
import { registrationPhase } from '../../../services/registration/registrationPhase';
import { dueNowCount } from '../../../services/registration/duePicks';
import { homeFaculty } from '../../../services/registration/homeFaculty';
import { chooseBanner } from './chooseBanner';
import { useZameraniFilter } from './useZameraniFilter';

/** What Registrace draws, derived from the slice (no fetching here). */
export function useRegistrationView() {
  const r = useAppStore((s) => s.registration);
  // Subscribed for the once-a-second pulse that moves the countdown.
  useAppStore((s) => s.now);
  const studyPlan = useStudyPlan();
  const now = isClock(r.clockOffset);
  const windows = useMemo(() => r.page?.windows ?? [], [r.page]);
  const arch = useMemo(() => r.page?.arch ?? [], [r.page]);

  const zam = useZameraniFilter();
  const specializace = specializaceOf(r.plan?.subPlans ?? []);

  // The zaměření group (rule 3): the semester's group whose subjects belong to zaměření.
  const zameraniGroup = useMemo(() => {
    const i = (r.plan?.groups ?? []).findIndex(
      (g) =>
        !g.wholePlan &&
        g.kind !== 'required' &&
        zameraniApplies(g, zam.groupHasZamerani(g.subjects), specializace)
    );
    return i >= 0 ? i : null;
  }, [r.plan, zam, specializace]);

  const zameranis = useMemo(
    () =>
      zameraniGroup === null || !r.plan
        ? null
        : zameraniCards({
            zameranis: zam.zameranis,
            offered: r.plan.groups.flatMap((g) => g.subjects),
            arch: new Set(arch.map((a) => a.code)),
            picks: new Set(r.picks.map((p) => p.code)),
            chosen: zam.picks,
            studyPlan,
            semester: r.plan.semester,
          }),
    [zameraniGroup, r.plan, r.picks, arch, zam, studyPlan]
  );

  // IS's own "chybí N" per group, never a count of zaměření (Dominik 2026-12-10).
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

  const missing = needs ? stillMissing(needs) : [];
  // "Nic ti nechybí" only when IS gave a number for every group it asks of.
  const needsKnown = needs !== null && needs.every((n) => n.known);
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
    // The scheduler's own count, so Odeslání means a send is really coming.
    due: dueNowCount(r),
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
    needsKnown,
    banner,
    semesterCredits,
    lastEnd,
    studyPlan,
    nextPickAt,
    specializace,
    phase,
    opened,
    zameraniGroup,
    zameranis,
  };
}
