import type { GroupNeed } from '../../../services/registration/requirements';

/** The group's name on screen. */
export function groupLabel(need: GroupNeed, t: (k: string) => string): string {
  if (need.group.wholePlan) return t('registration.groupWhole');
  if (need.group.kind === 'required') return t('registration.groupRequired');
  if (need.group.kind === 'elective') return t('registration.groupElective');
  return t('registration.groupOptional');
}

/** The grey line under a group: who fills it and when it is due. */
export function needSubline(
  need: GroupNeed,
  t: (k: string, p?: Record<string, string | number>) => string
) {
  if (need.group.kind === 'required') return t('registration.requiredAuto');
  if (need.group.wholePlan) {
    if (need.coveredByCurrent) return t('registration.coveredBy', { name: need.coveredByCurrent });
    return need.dueNow ? t('registration.wholeNow') : t('registration.wholeLater');
  }
  if (need.group.subPlan) return t('registration.fromZamerani');
  return null;
}
