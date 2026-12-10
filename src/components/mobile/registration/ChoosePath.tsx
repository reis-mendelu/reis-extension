import { Check, Clock } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { choosePath, type PathItem } from '../../../services/registration/choosePath';
import { csaSportByCode, CSA_CREDIT_CODES } from '../../../data/csaSports';
import { PathCard } from './PathCard';
import { pathSub, pathTitle } from './pathText';
import { iconDot } from './WaitingPicksCard';
import { pragueDate, pragueTime } from './format';
import { opensAtOf } from './pathText';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;
const isCredit = (code: string) => (CSA_CREDIT_CODES as readonly string[]).includes(code);
const isSport = (code: string) => !!csaSportByCode(code) || isCredit(code);

interface Props {
  view: View;
  /** iPad: the open group sits beside the path, so the cards only select it. */
  selected?: string;
  onSelect?: (item: PathItem) => void;
}

/** Výběr as a path of the semester's groups, Sport and Navíc (mockup P1a). */
export function ChoosePath({ view, selected, onSelect }: Props) {
  const { t, language } = useTranslation();
  const openAdd = useAppStore((s) => s.openRegistrationAdd);
  const openSport = useAppStore((s) => s.openRegistrationSport);
  const { r, arch, needs } = view;
  const items = useMemo(() => {
    const codes = [...arch.map((a) => a.code), ...r.picks.map((p) => p.code)];
    return choosePath({
      needs: needs ?? [],
      arch,
      picks: r.picks,
      sportCodes: new Set(codes.filter(isSport)),
    });
  }, [needs, arch, r.picks]);
  const credit = items.find((i) => i.kind === 'sport')?.rows.find((x) => isCredit(x.code));
  const open = (item: PathItem) => {
    if (onSelect) return onSelect(item);
    if (item.kind === 'sport') return openSport();
    openAdd(item.need?.index);
  };
  return (
    <>
      <ol data-testid="registration-path" className="flex flex-col">
        {items.map((item, i) => (
          <PathCard
            key={item.key}
            item={{
              ...item,
              // The credit rides on the sport it came with: "+1 kr.", no row of its own.
              rows: item.kind === 'sport' ? item.rows.filter((x) => !isCredit(x.code)) : item.rows,
            }}
            title={pathTitle(item, t)}
            sub={pathSub(item, t, language, view.specializace !== null)}
            last={i === items.length - 1}
            compact={!!onSelect && item.need !== null && item.need.index === view.zameraniGroup}
            selected={selected === item.key}
            pill={(code) =>
              credit &&
              item.kind === 'sport' &&
              code === item.rows.find((x) => !isCredit(x.code))?.code
                ? t('registration.creditPill', { count: credit.credits })
                : null
            }
            onOpen={() => open(item)}
          />
        ))}
      </ol>
      <Legend at={opensAtOf(view)} />
    </>
  );
}

/** "✓ už v IS · 🕓 odejde 9. 12. ve 2:45" under the path. */
export function Legend({ at }: { at: number | null }) {
  const { t } = useTranslation();
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm text-base-content/70">
      <span className="inline-flex items-center gap-1.5">
        <span className={`${iconDot} size-6 bg-success/15 text-success`} aria-hidden>
          <Check size={14} strokeWidth={3} />
        </span>
        {t('registration.legendInIs')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className={`${iconDot} size-6 bg-info/15 text-info`} aria-hidden>
          <Clock size={14} />
        </span>
        {at === null
          ? t('registration.legendNow')
          : t('registration.legendAt', { date: pragueDate(at), time: pragueTime(at) })}
      </span>
    </p>
  );
}
