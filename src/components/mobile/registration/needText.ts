import type { GroupNeed } from '../../../services/registration/requirements';

/** The group's name on screen. */
export function groupLabel(
  need: GroupNeed,
  t: (k: string, p?: Record<string, string | number>) => string
): string {
  if (need.group.wholePlan) {
    // Stacked whole-plan groups (mockup 7c): numbered in IS's order.
    return need.wholeOrdinal
      ? t('registration.groupWholeNumbered', { n: need.wholeOrdinal })
      : t('registration.groupWhole');
  }
  if (need.group.kind === 'required') return t('registration.groupRequired');
  if (need.group.kind === 'elective') return t('registration.groupElective');
  return t('registration.groupOptional');
}

/** The grey line under a group: who fills it and when it is due. */
export function needSubline(
  need: GroupNeed,
  t: (k: string, p?: Record<string, string | number>) => string,
  /** The sub-plan is a specializace (IS's choice), not zaměření the student picks. */
  specializace = false
) {
  if (need.group.kind === 'required') return t('registration.requiredAuto');
  if (need.group.wholePlan) {
    if (need.coveredByCurrent) return t('registration.coveredBy', { name: need.coveredByCurrent });
    // Met: when it was due no longer matters.
    if (need.tone === 'met' || need.tone === 'ok') return null;
    return need.dueNow ? t('registration.wholeNow') : t('registration.wholeLater');
  }
  if (need.group.subPlan) {
    return t(specializace ? 'registration.fromSpecializace' : 'registration.fromZamerani');
  }
  if (need.tone === null && need.group.kind === 'optional') return t('registration.optionalNone');
  return null;
}
