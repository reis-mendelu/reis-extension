import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { Sheet } from '../../primitives/Sheet';
import { SheetHeader } from '../../primitives/SheetHeader';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useAppStore } from '../../../../store/useAppStore';
import { csaSportByCode } from '../../../../data/csaSports';
import { sportCost } from '../../../../services/registration/sportRules';
import { creditText, notFoundText } from './sportText';
import { useSportView } from './useSportView';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 border-t border-base-content/10 px-4 py-3 first:border-t-0">
      <div className="w-16 flex-shrink-0 text-sm text-base-content/70">{label}</div>
      <div className="min-w-0 flex-1 text-sm text-base-content">{children}</div>
    </div>
  );
}

/**
 * One sport (mockup 9a): where, when, what it costs this student. The rest
 * (what to bring, the description) is CSA's, on CSA's page.
 */
export function SportDetailSheet({ code, onClose }: { code: string; onClose: () => void }) {
  const { t } = useTranslation();
  const view = useSportView();
  const add = useAppStore((s) => s.addSportPick);
  const remove = useAppStore((s) => s.removeSportPick);
  const sport = csaSportByCode(code);
  if (!sport) return null;
  const picked = view.sem.picks.includes(code);
  const inArch = view.inArch(code);
  const cost = sportCost(code, view.sem);
  const where = sport.venue
    ? t(`registrationSport.place.${sport.venue}`)
    : `${t(`registrationSport.place.${sport.place}`)}${sport.place === 'other' ? '' : `, ${t(`registrationSport.place.${sport.place}Hint`)}`}`;
  const price =
    cost.kind === 'free'
      ? `${t('registrationSport.costFree', { ordinal: cost.ordinal, of: cost.of })}`
      : cost.kind === 'paid'
        ? t('registrationSport.paidNote', { ordinal: cost.ordinal })
        : cost.kind === 'gym'
          ? t('registrationSport.gymNote')
          : t('registrationSport.ruleAny');
  return (
    <Sheet size="full" variant="screen" onClose={onClose}>
      <div data-testid="registration-sport-detail" className="flex flex-1 flex-col overflow-hidden">
        <SheetHeader
          title={sport.name}
          subtitle={`${sport.code} · CSA · ${creditText(t, code, view)}`}
          onBack={onClose}
        />
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-32 pt-2">
            <section className="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
              <Row label={t('registrationSport.detailWhere')}>
                {sport.place === 'other' && !sport.venue
                  ? t('registrationSport.place.otherHint')
                  : where}
              </Row>
              <Row label={t('registrationSport.detailWhen')}>
                {t('registrationSport.detailWhenValue')}
              </Row>
              <Row label={t('registrationSport.detailPrice')}>{price}</Row>
              <a
                href={sport.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center gap-2 border-t border-base-content/10 px-4 text-sm font-semibold text-base-content"
              >
                {t('registrationSport.detailFull')}
                <ExternalLink size={15} aria-hidden />
              </a>
            </section>
            <p className="px-1 text-xs leading-snug text-base-content/70">
              {t('registrationSport.detailSource')}
            </p>
          </div>
        </div>
        <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
          {view.notFound && (
            <p role="status" className="mx-auto mb-2 max-w-2xl text-sm text-base-content">
              {notFoundText(t, view.notFound)}
            </p>
          )}
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <div className="min-w-0 flex-1 text-sm font-semibold text-base-content">
              {inArch
                ? t('registration.registeredTitle')
                : picked
                  ? t('registrationSport.barPicked', { name: sport.name })
                  : creditText(t, code, view)}
            </div>
            {!inArch &&
              (picked && view.sending(code) ? (
                <span className="flex-shrink-0 text-sm font-medium text-base-content/80">
                  {t('registration.sendingTag')}
                </span>
              ) : picked ? (
                <button
                  type="button"
                  disabled={view.resolving !== null}
                  onClick={() => remove(code)}
                  className="btn btn-outline min-h-11 px-5"
                >
                  {t('registration.remove')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={view.resolving !== null}
                  onClick={() => void add(code)}
                  className="btn btn-primary min-h-11 px-5"
                >
                  {t('registration.add')}
                </button>
              ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
