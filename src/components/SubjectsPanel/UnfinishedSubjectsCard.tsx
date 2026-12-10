import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * IS's "Neukončené předměty" (registrace.pl): subjects left unfinished in an
 * earlier period, which IS offers for enrolment again. One card for both
 * trees' Předměty. Read only: it shows what IS lists and links nowhere, so it
 * has no counter. Nothing while IS lists none.
 */
export function UnfinishedSubjectsCard({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const subjects = useAppStore((s) => s.unfinishedSubjects);
  if (subjects.length === 0) return null;
  return (
    <section
      data-testid="unfinished-subjects"
      className={`rounded-2xl border border-base-300 bg-base-100 px-4 py-3 ${className}`}
    >
      <h3 className="text-sm font-semibold text-base-content">{t('subjects.unfinished.title')}</h3>
      <p className="text-xs text-base-content/70">{t('subjects.unfinished.hint')}</p>
      <ul className="mt-2 flex flex-col divide-y divide-base-300">
        {subjects.map((s) => (
          <li key={`${s.code}-${s.period}`} className="py-2 first:pt-0 last:pb-0">
            <div className="text-sm font-medium text-base-content">{s.name}</div>
            <div className="text-xs text-base-content/70">
              {s.code} · {s.period}
            </div>
            {s.note && <div className="mt-0.5 text-xs text-base-content">{s.note}</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
