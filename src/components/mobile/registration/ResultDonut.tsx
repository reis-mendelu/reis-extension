import { useTranslation } from '../../../hooks/useTranslation';
import type { SendResultView } from '../../../services/registration/sendResult';
import { card } from './PhaseParts';

const R = 36;
const C = 2 * Math.PI * R;

/** "4/5" and its three parts (P3b): in the limit, over it, refused. */
export function ResultDonut({ result, refused }: { result: SendResultView; refused: number }) {
  const { t } = useTranslation();
  const parts = [
    { n: result.ok.length, ring: 'text-success', dot: 'bg-success', key: 'donutOk' },
    { n: result.over.length, ring: 'text-warning', dot: 'bg-warning', key: 'donutOver' },
    { n: refused, ring: 'text-error', dot: 'bg-error', key: 'donutRefused' },
  ];
  const all = Math.max(1, result.sent);
  let offset = 0;
  return (
    <section
      data-testid="registration-donut"
      className={`${card} flex items-center gap-5 px-4 py-4`}
    >
      <div
        role="img"
        aria-label={t('registration.donutLabel', { have: result.inIs, all: result.sent })}
        className="relative size-24 flex-shrink-0"
      >
        <svg viewBox="0 0 88 88" className="size-full -rotate-90" aria-hidden>
          {parts.map((p) => {
            const len = (p.n / all) * C;
            const el = p.n ? (
              <circle
                key={p.key}
                cx="44"
                cy="44"
                r={R}
                fill="none"
                strokeWidth="10"
                className={`stroke-current ${p.ring}`}
                strokeDasharray={`${Math.max(0, len - 2)} ${C}`}
                strokeDashoffset={-offset}
              />
            ) : null;
            offset += len;
            return el;
          })}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-base-content">
          {result.inIs}/{result.sent}
        </span>
      </div>
      <ul className="flex min-w-0 flex-col gap-1">
        {parts
          .filter((p) => p.n > 0)
          .map((p) => (
            <li key={p.key} className="flex items-center gap-2 text-base text-base-content">
              <span className={`size-3 flex-shrink-0 rounded-sm ${p.dot}`} aria-hidden />
              {t(`registration.${p.key}`, { count: p.n })}
            </li>
          ))}
      </ul>
    </section>
  );
}
