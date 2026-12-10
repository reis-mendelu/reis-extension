import type { PathItem } from '../../../services/registration/choosePath';
import { pluralSuffix } from '../../../utils/plural';
import { groupLabel, needSubline } from './needText';
import type { useRegistrationView } from './useRegistrationView';

type T = (k: string, p?: Record<string, string | number>) => string;

/** The card's name on the Výběr path. */
export function pathTitle(item: PathItem, t: T): string {
  if (item.kind === 'sport') return t('registrationSport.card');
  if (item.kind === 'extra') return t('registration.groupExtra');
  return groupLabel(item.need!, t);
}

/**
 * The grey line under it (mockup P1a): "Zaměření 1 ze 2 · vyber ještě 1",
 * "Nic nepřidávej: stačí Management, který máš teď", "IS je zaregistroval sám".
 */
export function pathSub(
  item: PathItem,
  t: T,
  language: string,
  specializace: boolean
): string | null {
  if (item.kind === 'sport') return t('registration.optional');
  if (item.kind === 'extra') return t('registration.pathExtra');
  const need = item.need!;
  if (need.unit === 'zamerani') {
    const counted = { have: need.have, min: need.min ?? 0 };
    return need.missing > 0
      ? t('registration.pathZamerani', { ...counted, missing: need.missing })
      : t('registration.pathZameraniDone', counted);
  }
  if (need.coveredByCurrent) return t('registration.pathCovered', { name: need.coveredByCurrent });
  const line = needSubline(need, t, specializace);
  const status =
    need.missing <= 0 || need.tone === null
      ? null
      : need.unit === 'credits'
        ? t('registration.missingCredits', { count: need.missing })
        : t(`registration.missingSubjects${pluralSuffix(language, need.missing)}`, {
            count: need.missing,
          });
  return [line, status].filter(Boolean).join(' · ') || null;
}

/** When what the student picks now goes out: the opening ahead, or null when it goes at once. */
export function opensAtOf(view: ReturnType<typeof useRegistrationView>): number | null {
  return view.nextPickAt ?? (view.banner.kind === 'before' ? view.banner.at : null);
}
