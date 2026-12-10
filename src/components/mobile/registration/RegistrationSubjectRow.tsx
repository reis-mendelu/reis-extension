import { Check } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { RegSubject } from '../../../api/registration/types';

interface Props {
  subject: RegSubject;
  first?: boolean;
  /** Where the subject also belongs ("ze skupiny Povinně volitelné"); it never blocks the pick. */
  note?: string | null;
}

/**
 * One subject to pick (mockup P1c): Přidat, "✓ Vybráno" once picked (a tap
 * takes it back), "✓ už v IS" when IS has it.
 */
export function RegistrationSubjectRow({ subject, first, note }: Props) {
  const { t } = useTranslation();
  const picked = useAppStore((s) => s.registration.picks.some((p) => p.code === subject.code));
  const inArch = useAppStore(
    (s) => s.registration.page?.arch?.some((a) => a.code === subject.code) ?? false
  );
  const add = useAppStore((s) => s.addRegistrationPick);
  const remove = useAppStore((s) => s.removeRegistrationPick);
  return (
    <div
      data-testid="registration-subject"
      className={`flex min-h-14 items-center gap-3 px-4 py-2.5 ${first ? '' : 'border-t border-base-content/10'}`}
    >
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 font-medium text-base-content">{subject.name}</div>
        <div className="text-xs text-base-content/70">
          {subject.code}
          {subject.faculty ? ` · ${subject.faculty}` : ''} ·{' '}
          {t('registration.credits', { count: subject.credits })}
          {note ? ` · ${note}` : ''}
        </div>
      </div>
      {inArch ? (
        <span className="inline-flex flex-shrink-0 items-center gap-1 text-sm font-medium text-base-content/80">
          <Check size={14} className="text-success" aria-hidden />
          {t('registration.legendInIs')}
        </span>
      ) : picked ? (
        <button
          type="button"
          aria-pressed
          aria-label={t('registration.pickedRemove', { name: subject.name })}
          onClick={() => remove(subject.code)}
          className="btn btn-sm min-h-11 flex-shrink-0 gap-1 border-0 bg-primary/15 px-3 text-base-content"
        >
          <Check size={16} aria-hidden />
          {t('registration.picked')}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => add(subject)}
          className="btn btn-outline btn-sm min-h-11 flex-shrink-0 px-4"
        >
          {t('registration.add')}
        </button>
      )}
    </div>
  );
}
