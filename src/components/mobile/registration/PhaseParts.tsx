import type { ReactNode } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';

export const card = 'flex-shrink-0 rounded-2xl border border-base-300 bg-base-100';
export const sectionTitle = 'text-xs font-semibold uppercase tracking-wider text-base-content/70';

/** The big heading every phase opens with ("Odesíláme…", "Jsi v pořadí"). */
export function PhaseHeading({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <div className="px-1">
      <h1 className="text-3xl font-bold text-base-content">{title}</h1>
      {sub && <p className="mt-1 text-base text-base-content/80">{sub}</p>}
    </div>
  );
}

const chip =
  'inline-flex flex-shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold text-base-content';

/**
 * IS's state of a subject, as a chip (rule 8: never a place in the queue).
 * Ink on a tint, the glyph in the tone: the tone alone fails contrast in light.
 */
export function StateChip({ kind }: { kind: 'inIs' | 'waiting' | 'rejected' }) {
  const { t } = useTranslation();
  if (kind === 'waiting')
    return (
      <span className={`${chip} bg-info/15`}>
        <Clock size={14} className="text-info" aria-hidden />
        {t('registration.exemption.chipWaiting')}
      </span>
    );
  if (kind === 'rejected')
    return (
      <span className={`${chip} bg-error/15`}>
        <X size={14} className="text-error" aria-hidden />
        {t('registration.exemption.chipRejected')}
      </span>
    );
  return (
    <span className={`${chip} bg-success/15`}>
      <Check size={14} className="text-success" aria-hidden />
      {t('registration.chipInIs')}
    </span>
  );
}
