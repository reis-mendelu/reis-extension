import type { GroupNeed } from '../../../services/registration/requirements';
import { pluralSuffix } from '../../../utils/plural';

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

/**
 * The bottom bar's line while something is missing: one group by name with what
 * it lacks ("Ještě chybí: Povinně volitelné (1 předmět)"), several by name only.
 */
export function barMissing(
  missing: GroupNeed[],
  t: (k: string, p?: Record<string, string | number>) => string,
  language: string
): string {
  const one = missing.length === 1 ? missing[0] : undefined;
  if (one?.unit === 'zamerani') {
    // P1a: a zaměření is what the student chooses, so the bar counts in them.
    return t(`registration.barMissingZamerani${pluralSuffix(language, one.missing)}`, {
      count: one.missing,
    });
  }
  if (one) {
    const amount =
      one.unit === 'credits'
        ? t('registration.amountCredits', { count: one.missing })
        : t(`registration.amountSubjects${pluralSuffix(language, one.missing)}`, {
            count: one.missing,
          });
    return t('registration.barMissingNamed', { groups: `${groupLabel(one, t)} (${amount})` });
  }
  return t('registration.barMissingNamed', {
    groups: missing.map((n) => groupLabel(n, t)).join(', '),
  });
}
