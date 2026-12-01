import { Clock } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { HoursLines } from './HoursLines';

/**
 * A canteen's opening hours, under its dishes on both trees: SKM's own lines,
 * or the ones a reIS admin set where SKM's page is wrong (api/menzaHours.ts).
 * Shown as written, not parsed into "open now": the page words them freely.
 * Nothing when the page gave none.
 */
export function OutletHours({ hours, variant }: { hours: string[]; variant: 'sheet' | 'popover' }) {
  const { t } = useTranslation();
  if (hours.length === 0) return null;
  const sheet = variant === 'sheet';
  return (
    <div
      data-testid="outlet-hours"
      className={`flex items-start gap-2 text-base-content/70 ${sheet ? 'px-1 text-sm' : 'text-xs'}`}
    >
      <Clock size={sheet ? 16 : 14} className="mt-0.5 flex-shrink-0" aria-hidden />
      <div>
        <p className="sr-only">{t('menu.pizzeriaHours')}</p>
        <HoursLines lines={hours} className="space-y-0.5" />
      </div>
    </div>
  );
}
