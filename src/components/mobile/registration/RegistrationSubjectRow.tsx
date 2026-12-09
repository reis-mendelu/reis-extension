import { Check } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { RegSubject } from '../../../api/registration/types';

interface Props {
  subject: RegSubject;
  tag?: string | null;
  first?: boolean;
}

/** One subject in Přidat: Přidat, or tinted with Odebrat once picked; "Zaregistrované" when in the arch. */
export function RegistrationSubjectRow({ subject, tag, first }: Props) {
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
      className={`flex min-h-14 items-center gap-3 px-4 py-2.5 ${first ? '' : 'border-t border-base-content/10'} ${
        picked ? 'bg-primary/10' : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 font-medium text-base-content">{subject.name}</div>
        <div className="text-xs text-base-content/70">
          {subject.code}
          {subject.faculty ? ` · ${subject.faculty}` : ''} ·{' '}
          {t('registration.credits', { count: subject.credits })}
          {tag ? ` · ${tag}` : ''}
        </div>
      </div>
      {inArch ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-base-content/80">
          <Check size={13} className="text-success" aria-hidden />
          {t('registration.registeredTitle')}
        </span>
      ) : picked ? (
        <button
          type="button"
          onClick={() => remove(subject.code)}
          className="btn btn-ghost btn-sm min-h-11 px-2 text-sm font-medium text-base-content/80"
        >
          {t('registration.remove')}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => add(subject)}
          className="btn btn-outline btn-primary btn-sm min-h-11 px-3"
        >
          {t('registration.add')}
        </button>
      )}
    </div>
  );
}
