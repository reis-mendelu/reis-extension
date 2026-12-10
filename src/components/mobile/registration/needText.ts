import type { GroupNeed } from '../../../services/registration/requirements';
import { pluralSuffix } from '../../../utils/plural';

/** IS's own minimum from the group's heading, "(min. 4 př.)", or ''. */
function isMinimum(need: GroupNeed): string {
  const m = /\(min\.[^)]*\)/.exec(need.group.title);
  return m ? ` ${m[0]}` : '';
}

/**
 * The group's name on screen, with IS's minimum as IS prints it ("Povinně
 * volitelné (min. 4 př.)"), so two groups of one kind are never confused and
 * every "chybí" names the group IS means.
 */
export function groupLabel(
  need: GroupNeed,
  t: (k: string, p?: Record<string, string | number>) => string
): string {
  if (need.group.wholePlan) {
    // Stacked whole-plan groups (mockup 7c): numbered in IS's order.
    return (
      (need.wholeOrdinal
        ? t('registration.groupWholeNumbered', { n: need.wholeOrdinal })
        : t('registration.groupWhole')) + isMinimum(need)
    );
  }
  if (need.group.kind === 'required') return t('registration.groupRequired');
  if (need.group.kind === 'elective') return t('registration.groupElective') + isMinimum(need);
  return t('registration.groupOptional') + isMinimum(need);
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
  // Only when IS itself says nothing is missing there: a volitelné group can have a minimum.
  if (need.group.kind === 'optional' && need.known && need.missing === 0)
    return t('registration.optionalNone');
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
  if (one) {
    const amount =
      one.unit === 'credits'
        ? t('registration.amountCredits', { count: one.missing })
        : t(`registration.amountSubjects${pluralSuffix(language, one.missing)}`, {
            count: one.missing,
          });
    return t('registration.barMissingNamed', { groups: `${groupLabel(one, t)} · ${amount}` });
  }
  return t('registration.barMissingNamed', {
    groups: missing.map((n) => groupLabel(n, t)).join(', '),
  });
}
