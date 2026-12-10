import { useState } from 'react';
import { useTranslation } from '../../../../hooks/useTranslation';
import type { CsaPlace, CsaSport } from '../../../../data/csaSports';
import { SportRow } from './SportRow';
import type { SportView } from './useSportView';

const PLACES: CsaPlace[] = ['areal', 'tesla', 'vodova', 'other'];
/** Rows a place shows before "Dalších N". */
const FOLD = 4;

function Place({ place, sports, view }: { place: CsaPlace; sports: CsaSport[]; view: SportView }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const shown = open ? sports : sports.slice(0, FOLD);
  const hidden = sports.length - shown.length;
  return (
    <div data-testid={`sport-place-${place}`}>
      <div className="border-y border-base-content/10 bg-base-200 px-4 pb-1.5 pt-2.5 first:border-t-0">
        <div className="text-sm font-semibold text-base-content">
          {t(`registrationSport.place.${place}`)}
        </div>
        <div className="text-xs text-base-content/70">
          {t(`registrationSport.place.${place}Hint`)}
        </div>
      </div>
      {shown.map((s, i) => (
        <SportRow key={s.code} sport={s} view={view} first={i === 0} />
      ))}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-12 w-full items-center justify-center border-t border-base-content/10 text-sm font-semibold text-base-content"
        >
          {t('registrationSport.more', { count: hidden })}
        </button>
      )}
    </div>
  );
}

/** "Kde se sportuje": the sports not picked yet, by where they take place (decision 21). */
export function SportPlaces({ view }: { view: SportView }) {
  const { t } = useTranslation();
  const carrier = view.plan.present ? view.mine.find((m) => m.code === view.plan.carrier) : null;
  return (
    <section data-testid="sport-places" className="flex-shrink-0">
      <div className="mb-1.5 px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-base-content/70">
          {t('registrationSport.placesTitle')}
        </h2>
        {carrier && (
          <p className="text-xs text-base-content/70">
            {t('registrationSport.creditTaken', { name: carrier.name })}
          </p>
        )}
      </div>
      <div className="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
        {PLACES.map((place) => {
          const sports = view.rest.filter((s) => s.place === place);
          return sports.length ? (
            <Place key={place} place={place} sports={sports} view={view} />
          ) : null;
        })}
      </div>
    </section>
  );
}
