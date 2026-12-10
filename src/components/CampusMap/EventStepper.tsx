import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { useEventSteps } from './useEventSteps';

/**
 * "‹ Předchozí · 3 / 10 · Další ›" under an open event: the way to the next
 * one without going back to the list. On the phone the card also swipes; this
 * row is what the iPad rail and the extension's panel have instead, and what
 * says on the phone that a swipe is there at all.
 */
export function EventStepper({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { index, total, neighbour, go } = useEventSteps();
  const rowRef = useRef<HTMLDivElement>(null);
  if (index < 0 || total < 2) return null;
  // The next event starts at its top: the rail and the extension's panel keep
  // their scroll across events, and these buttons sit at the foot of a long one.
  const step = (to: -1 | 1) => {
    let p = rowRef.current?.parentElement ?? null;
    for (; p; p = p.parentElement) {
      if (p.scrollTop > 0) {
        p.scrollTop = 0;
        break;
      }
    }
    go(to);
  };
  const prev = neighbour(-1);
  const next = neighbour(1);
  return (
    <div
      ref={rowRef}
      data-testid="event-stepper"
      className={`flex items-center justify-between ${className}`}
    >
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={!prev}
        aria-label={prev ? t('map.eventPrevNamed', { title: prev.title }) : t('map.eventPrev')}
        className="btn btn-ghost btn-sm min-h-11 gap-0.5 px-2 font-medium text-base-content/70"
      >
        <ChevronLeft size={16} aria-hidden />
        {t('map.eventPrev')}
      </button>
      <span className="text-xs tabular-nums text-base-content/60">
        {t('map.eventStep', { n: index + 1, total })}
      </span>
      <button
        type="button"
        onClick={() => step(1)}
        disabled={!next}
        aria-label={next ? t('map.eventNextNamed', { title: next.title }) : t('map.eventNext')}
        className="btn btn-ghost btn-sm min-h-11 gap-0.5 px-2 font-medium text-base-content/70"
      >
        {t('map.eventNext')}
        <ChevronRight size={16} aria-hidden />
      </button>
    </div>
  );
}
