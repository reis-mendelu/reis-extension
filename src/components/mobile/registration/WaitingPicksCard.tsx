import { Check, Clock } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import { pickOpensAt } from '../../../services/registration/opensAt';
import { pragueDate, pragueTime } from './format';

const NONE: never[] = [];

export const iconDot = 'flex flex-shrink-0 items-center justify-center rounded-full';

/**
 * "Odešleme 5 předmětů · 26 kr.": the waiting picks, one per line with a clock,
 * and below them one line of what is already in IS (mockup P2a, P2b, P3d).
 * A pick that goes out at another time than `at` (another faculty) says when.
 */
export function WaitingPicksCard({ at, now }: { at: number | null; now: number }) {
  const { t, language } = useTranslation();
  const picks = useAppStore((s) => s.registration.picks);
  const windows = useAppStore((s) => s.registration.page?.windows ?? NONE);
  const arch = useAppStore((s) => s.registration.page?.arch ?? NONE);
  const credits = picks.reduce((n, p) => n + p.credits, 0);
  return (
    <section
      data-testid="registration-waiting"
      className="flex-shrink-0 rounded-2xl border border-base-300 bg-base-100 px-4 py-3"
    >
      <h2 className="font-semibold text-base-content">
        {t(`registration.sendList${pluralSuffix(language, picks.length)}`, {
          count: picks.length,
          credits,
        })}
      </h2>
      <ul className="mt-1">
        {picks.map((p) => {
          const own = pickOpensAt(p, windows, now);
          const other = own !== null && at !== null && own !== at && own > now;
          return (
            <li key={p.code} className="flex min-h-10 items-center gap-3 py-1">
              <span className={`${iconDot} size-7 bg-info/15 text-info`}>
                <Clock size={15} aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-base-content">{p.name}</span>
              {other && (
                <span className="flex-shrink-0 text-xs text-base-content/70">
                  {at !== null && pragueDate(own) !== pragueDate(at)
                    ? t('registration.pickAtDate', { date: pragueDate(own), time: pragueTime(own) })
                    : t('registration.pickAt', { time: pragueTime(own) })}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {arch.length > 0 && (
        <div className="mt-2 flex items-start gap-3 border-t border-base-content/10 pt-2.5">
          <span className={`${iconDot} size-7 bg-success/15 text-success`}>
            <Check size={15} aria-hidden />
          </span>
          <span className="min-w-0 flex-1 pt-0.5 text-sm text-base-content/80">
            {t('registration.alreadyInIs', { names: arch.map((a) => a.name).join(', ') })}
          </span>
        </div>
      )}
    </section>
  );
}
