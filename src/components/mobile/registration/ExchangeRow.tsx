import { useTranslation } from '../../../hooks/useTranslation';
import type { RegSubject } from '../../../api/registration/types';
import { exchangeRange } from '../../../services/registration/subPlan';

/**
 * IS's recognised-exchange placeholders (EXA-UP03…05, decision 19) as one row:
 * nothing to add now, they are filled after the stay abroad (mockup 5b, 7b).
 */
export function ExchangeRow({ subjects, first }: { subjects: RegSubject[]; first: boolean }) {
  const { t } = useTranslation();
  const range = exchangeRange(subjects);
  const codes = range.last
    ? t('registration.exchangeRange', { first: range.first, last: range.last })
    : range.first;
  return (
    <div
      data-testid="registration-exchange"
      className={`flex min-h-14 items-center gap-3 px-4 py-2.5 ${first ? '' : 'border-t border-base-content/10'}`}
    >
      <div className="min-w-0 flex-1">
        <div className="font-medium text-base-content">{t('registration.exchangeTitle')}</div>
        <div className="text-xs text-base-content/70">
          {t('registration.exchangeCodes', { codes })}
        </div>
      </div>
      <span className="rounded-full bg-base-content/10 px-2 py-0.5 text-xs font-medium text-base-content/80">
        {t('registration.afterExchange')}
      </span>
    </div>
  );
}
