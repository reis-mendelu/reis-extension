import { CalendarDays, Check } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import type { RegPhase } from '../../../services/registration/registrationPhase';

const STEPS: RegPhase[] = ['choose', 'wait', 'send', 'queue'];
const LABEL: Record<RegPhase, string> = {
  choose: 'registration.stepChoose',
  wait: 'registration.stepWait',
  send: 'registration.stepSend',
  queue: 'registration.stepQueue',
};

/**
 * Výběr → Čekání → Odeslání → V pořadí → Rozvrh (Dominik 2026-12-10, mockup P1–P4).
 * Rozvrh is the January zápis, a phase reIS does not cover yet: always grey,
 * with no date, since registrace.pl gives none.
 */
export function RegistrationStepper({ phase, warn }: { phase: RegPhase; warn?: boolean }) {
  const { t } = useTranslation();
  const current = STEPS.indexOf(phase);
  return (
    <ol data-testid="registration-stepper" className="grid grid-cols-5 px-1 pb-1 pt-2">
      {STEPS.map((step, i) => {
        const done = i < current;
        const now = i === current;
        const ring = now
          ? warn
            ? 'border-warning bg-base-100 text-base-content ring-4 ring-warning/20'
            : 'border-primary bg-base-100 text-base-content ring-4 ring-primary/20'
          : done
            ? 'border-primary bg-primary text-primary-content'
            : 'border-base-content/20 bg-base-100 text-base-content/70';
        return (
          <li
            key={step}
            data-step={step}
            aria-current={now ? 'step' : undefined}
            className="relative flex flex-col items-center gap-1 text-center"
          >
            <span
              aria-hidden
              className={`absolute left-1/2 top-[15px] w-full ${
                i === STEPS.length - 1
                  ? 'border-t-2 border-dashed border-base-content/20'
                  : done
                    ? 'h-0.5 bg-primary'
                    : 'h-0.5 bg-base-content/15'
              }`}
            />
            <span
              className={`relative z-10 flex size-8 items-center justify-center rounded-full border-2 text-sm font-semibold ${ring}`}
            >
              {done ? <Check size={16} strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            <span
              className={`text-[11px] leading-tight min-[360px]:text-xs ${now ? 'font-semibold text-base-content' : 'text-base-content/70'}`}
            >
              {t(LABEL[step])}
              {now && <span className="block">{t('registration.stepNow')}</span>}
            </span>
          </li>
        );
      })}
      <li className="relative flex flex-col items-center gap-1 text-center">
        <span className="relative z-10 flex size-8 items-center justify-center rounded-full border-2 border-dashed border-base-content/20 bg-base-100 text-base-content/50">
          <CalendarDays size={15} aria-hidden />
        </span>
        <span className="text-[11px] leading-tight text-base-content/70 min-[360px]:text-xs">
          {t('registration.stepTimetable')}
        </span>
      </li>
    </ol>
  );
}
