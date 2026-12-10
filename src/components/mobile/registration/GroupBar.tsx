import { useTranslation } from '../../../hooks/useTranslation';
import { pluralSuffix } from '../../../utils/plural';
import type { GroupNeed } from '../../../services/registration/requirements';
import { choosePath } from '../../../services/registration/choosePath';
import { csaSportByCode, CSA_CREDIT_CODES } from '../../../data/csaSports';
import { barMissing } from './needText';
import { opensAtOf } from './pathText';
import { pragueTime } from './format';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;
const isSport = (code: string) =>
  !!csaSportByCode(code) || (CSA_CREDIT_CODES as readonly string[]).includes(code);

/**
 * The bar of a group's screen (P1b): what the group still misses and what is
 * picked in it; of Navíc (P1c): how many extra subjects and when they go.
 * Hotovo never blocks (rule 5): an outline while something is missing.
 */
export function GroupBar({
  view,
  need,
  onDone,
}: {
  view: View;
  need: GroupNeed | null;
  onDone: () => void;
}) {
  const { t, language } = useTranslation();
  const codes = [...view.arch.map((a) => a.code), ...view.r.picks.map((p) => p.code)];
  const items = choosePath({
    needs: view.needs ?? [],
    arch: view.arch,
    picks: view.r.picks,
    sportCodes: new Set(codes.filter(isSport)),
  });
  const item = items.find((i) => (need ? i.need?.index === need.index : i.kind === 'extra'));
  const rows = item?.rows ?? [];
  const credits = rows.reduce((n, r) => n + r.credits, 0);
  const missing = need ? need.missing > 0 && need.dueNow && !need.coveredByCurrent : false;
  const at = opensAtOf(view);
  const when = rows.some((r) => r.state === 'waiting')
    ? at === null
      ? t('registration.leavesNow')
      : t('registration.leavesAt', { time: pragueTime(at) })
    : null;

  // "Nic ti nechybí" only on IS's own word: a group with no number says what is picked.
  const line1 = need
    ? missing
      ? barMissing([need], t, language)
      : need.known
        ? t('registration.barAllSet')
        : t(`registration.groupBar${pluralSuffix(language, rows.length)}`, {
            count: rows.length,
            credits,
          })
    : rows.length
      ? t(`registration.extraBar${pluralSuffix(language, rows.length)}`, { count: rows.length })
      : t('registration.extraNone');
  const line2 = need
    ? t(`registration.groupBar${pluralSuffix(language, rows.length)}`, {
        count: rows.length,
        credits,
      })
    : [t('registration.credits', { count: credits }), when].filter(Boolean).join(' · ');

  return (
    <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
      <div className="mx-auto flex max-w-2xl items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-sm font-semibold text-base-content">{line1}</div>
          <div className="text-xs text-base-content/70">{line2}</div>
        </div>
        <button
          type="button"
          data-testid="registration-group-done"
          onClick={onDone}
          className={`btn min-h-11 px-6 ${missing ? 'btn-outline' : 'btn-primary'}`}
        >
          {t('registration.done')}
        </button>
      </div>
    </div>
  );
}
