import { CalendarDays } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { iconDot } from './WaitingPicksCard';

/** The next phase, greyed (P4a): no month, its date is not known yet. */
export function RozvrhCard() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-shrink-0 items-center gap-4 rounded-2xl border-2 border-dashed border-base-content/20 px-4 py-4">
      <span className={`${iconDot} size-12 bg-base-200 text-base-content/70`}>
        <CalendarDays size={22} aria-hidden />
      </span>
      <div className="min-w-0">
        <div className="font-semibold text-base-content/80">{t('registration.rozvrhTitle')}</div>
        <div className="text-sm text-base-content/70">{t('registration.rozvrhSub')}</div>
      </div>
    </div>
  );
}
