import { useMemo } from 'react';
import { useStudyPlan } from '../../../hooks/useStudyPlan';
import { useZameraniPicks } from '../../SubjectsPanel/useZameraniPicks';
import { buildSubjectToZameranis, normalizeZameraniName } from '../../SubjectsPanel/utils';
import type { RegSubject } from '../../../api/registration/types';
import type { Zamerani } from '../../../types/studyPlan';

/**
 * Decision 9: a zaměření group shows only the subjects of the student's own
 * zaměření, the pick Studijní plán already stores (useZameraniPicks; IS does
 * not record it). With fewer picks than the plan's minimum the student
 * chooses first.
 */
export function useZameraniFilter() {
  const plan = useStudyPlan();
  const { effectivePicks, togglePick } = useZameraniPicks();
  const subjectTo = useMemo(() => buildSubjectToZameranis(plan), [plan]);
  const zameranis: Zamerani[] = plan?.zameranis ?? [];
  const minimum = plan?.zameraniMinimum ?? (zameranis.length ? 2 : 0);
  const pickedNames = zameranis
    .filter((z) => effectivePicks.has(normalizeZameraniName(z.name)))
    .map((z) => z.name.replace(/^Zaměření:\s*/i, ''));

  /** The zaměření of a subject, by name, or [] when it belongs to none. */
  const zameraniOf = (code: string): string[] => subjectTo.get(code) ?? [];
  const labelOf = (code: string): string | null => {
    const norm = zameraniOf(code).find((n) => effectivePicks.has(n));
    const z = zameranis.find((x) => normalizeZameraniName(x.name) === norm);
    return z ? z.name.replace(/^Zaměření:\s*/i, '') : null;
  };
  const visible = (s: RegSubject) => {
    const of = zameraniOf(s.code);
    return of.length === 0 || of.some((n) => effectivePicks.has(n));
  };
  const groupHasZamerani = (subjects: RegSubject[]) =>
    subjects.some((s) => zameraniOf(s.code).length > 0);
  const needsChoice = zameranis.length > 0 && pickedNames.length < minimum;

  return {
    zameranis,
    minimum,
    pickedNames,
    picks: effectivePicks,
    togglePick,
    visible,
    labelOf,
    groupHasZamerani,
    needsChoice,
  };
}
