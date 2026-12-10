import { Check, ChevronRight, Clock, Plus } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import type { PathItem } from '../../../services/registration/choosePath';
import { ProgressRing } from './ProgressRing';
import { iconDot } from './WaitingPicksCard';

interface Props {
  item: PathItem;
  title: string;
  sub: string | null;
  /** Rows hidden (the iPad's path, where the open group shows them beside it). */
  compact?: boolean;
  last: boolean;
  selected?: boolean;
  /** "+1 kr." beside a row (the sport credit). */
  pill?: (code: string) => string | null;
  onOpen: () => void;
}

function Node({ node }: { node: PathItem['node'] }) {
  if (node.type === 'ring') return <ProgressRing have={node.have} min={node.min} />;
  if (node.type === 'plus')
    return (
      <span
        className={`${iconDot} size-10 border-2 border-dashed border-base-content/25 text-base-content/70`}
      >
        <Plus size={18} aria-hidden />
      </span>
    );
  return (
    <span className={`${iconDot} size-10 bg-primary text-primary-content`}>
      <Check size={20} strokeWidth={3} aria-hidden />
    </span>
  );
}

/** One stop on the Výběr path (mockup P1a): its state on the left, the group's card on the right. */
export function PathCard({ item, title, sub, compact, last, selected, pill, onOpen }: Props) {
  const { t } = useTranslation();
  const ring = item.now || selected ? 'border-2 border-primary' : 'border border-base-300';
  return (
    <li className="relative flex gap-3" data-testid="registration-path-item" data-kind={item.key}>
      <div className="flex w-10 flex-shrink-0 flex-col items-center pt-2">
        <Node node={item.node} />
        {!last && <span aria-hidden className="mt-1 w-0.5 flex-1 bg-base-content/15" />}
      </div>
      <button
        type="button"
        onClick={onOpen}
        aria-current={selected ? 'true' : undefined}
        className={`mb-3 min-w-0 flex-1 rounded-2xl bg-base-100 px-4 py-3 text-left ${ring}`}
      >
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-base-content">{title}</span>
            {sub && <span className="block text-sm text-base-content/70">{sub}</span>}
          </span>
          {item.now && (
            <span className="badge flex-shrink-0 border-0 bg-primary/20 font-semibold text-base-content">
              {t('registration.stepNow')}
            </span>
          )}
          <ChevronRight
            size={18}
            className="mt-0.5 flex-shrink-0 text-base-content/50"
            aria-hidden
          />
        </span>
        {!compact && item.rows.length > 0 && (
          <span className="mt-2 flex flex-col gap-1.5">
            {item.rows.map((r) => (
              <span key={r.code} className="flex items-center gap-2.5">
                <span
                  className={`${iconDot} size-6 ${r.state === 'inIs' ? 'bg-success/15 text-success' : 'bg-info/15 text-info'}`}
                  aria-label={t(
                    r.state === 'inIs' ? 'registration.legendInIs' : 'registration.legendWaiting'
                  )}
                >
                  {r.state === 'inIs' ? <Check size={14} strokeWidth={3} /> : <Clock size={14} />}
                </span>
                <span className="min-w-0 flex-1 text-sm text-base-content">{r.name}</span>
                {pill?.(r.code) && (
                  <span className="badge badge-ghost flex-shrink-0 text-xs font-semibold">
                    {pill(r.code)}
                  </span>
                )}
              </span>
            ))}
          </span>
        )}
      </button>
    </li>
  );
}
