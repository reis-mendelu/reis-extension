import { AlertTriangle, Check, Clock, ExternalLink, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from '../../../../hooks/useTranslation';
import { CSA_FEES_URL, CSA_OFFER_URL } from '../../../../data/csaSports';
import { freeText, ruleText } from './sportText';
import type { SportView } from './useSportView';

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 border-b border-base-content/10 px-4 py-2.5">
      <span className="mt-0.5 flex-shrink-0">{icon}</span>
      <span className="text-sm leading-snug text-base-content">{children}</span>
    </div>
  );
}

function Link({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-base-content"
    >
      {children}
      <ExternalLink size={15} aria-hidden />
    </a>
  );
}

/**
 * The rules, on top of Sport (8a): free sports for the whole study, the credit
 * with the first sport (only while IS's plan shows one still free), the hour at zápis. With no free sport left (8c) the
 * card says so and why paying matters.
 */
export function SportRulesCard({ view }: { view: SportView }) {
  const { t } = useTranslation();
  const none = view.freeLeft === 0;
  return (
    <section
      data-testid="sport-rules"
      className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100"
    >
      <div className="flex items-center justify-between gap-2 border-b border-base-content/10 px-4 pb-3 pt-3.5">
        <h2 className="text-base font-bold text-base-content">
          {none ? t('registrationSport.noneFreeTitle') : t('registrationSport.rulesTitle')}
        </h2>
        <span
          className={`flex-shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
            none ? 'bg-warning/20 text-base-content' : 'bg-success/15 text-base-content'
          }`}
        >
          {freeText(t, view)}
        </span>
      </div>
      {none ? (
        <>
          <Line icon={<Check size={17} className="text-base-content/70" />}>
            {t('registrationSport.noneFreeBody')}
          </Line>
          <Line icon={<AlertTriangle size={17} className="text-warning" />}>
            {t('registrationSport.unpaid')}
          </Line>
          <Link href={CSA_FEES_URL}>{t('registrationSport.payLink')}</Link>
        </>
      ) : (
        <>
          <Line icon={<Check size={17} className="text-success" />}>{ruleText(t, view)}</Line>
          {view.creditFree && (
            <Line icon={<Plus size={17} className="text-primary" />}>
              {t('registrationSport.ruleCredit')}
            </Line>
          )}
          <Line icon={<Clock size={17} className="text-base-content/70" />}>
            {t('registrationSport.ruleHour')}
          </Line>
          <Link href={CSA_OFFER_URL}>{t('registrationSport.rulesLink')}</Link>
        </>
      )}
    </section>
  );
}
