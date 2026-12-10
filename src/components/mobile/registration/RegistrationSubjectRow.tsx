import { useState } from 'react';
import { Check, Clock } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { RegSubject } from '../../../api/registration/types';
import { RemoveArchSheet } from './RemoveArchSheet';
import { SubjectFacts } from './SubjectFacts';

interface Props {
  subject: RegSubject;
  first?: boolean;
  /** Where the subject also belongs ("ze skupiny Povinně volitelné"); it never blocks the pick. */
  note?: string | null;
  /** Passed in an earlier semester (a zaměření card): nothing to add or remove. */
  passed?: boolean;
}

const action = 'btn btn-sm min-h-11 flex-shrink-0 px-4';

/**
 * One subject to pick (mockup P1c). The row itself does nothing: only its
 * button acts (Dominik 2026-12-10, a tap must never add). Přidat adds; a
 * waiting pick and a subject in IS both say Odebrat, the latter through the
 * removal confirm, which posts IS's own remove for that one row. A row IS
 * gives no remove box says so instead of offering a button that cannot work.
 */
export function RegistrationSubjectRow({ subject, first, note, passed }: Props) {
  const { t } = useTranslation();
  const picked = useAppStore((s) => s.registration.picks.some((p) => p.code === subject.code));
  const archRow = useAppStore(
    (s) => s.registration.page?.arch?.find((a) => a.code === subject.code) ?? null
  );
  const add = useAppStore((s) => s.addRegistrationPick);
  const remove = useAppStore((s) => s.removeRegistrationPick);
  const [confirm, setConfirm] = useState(false);
  const state = passed ? 'passed' : archRow ? 'inIs' : picked ? 'picked' : 'none';
  const status =
    state === 'inIs'
      ? t('registration.legendInIs')
      : state === 'picked'
        ? t('registration.legendWaiting')
        : null;
  return (
    <div
      data-testid="registration-subject"
      data-state={state}
      className={`flex min-h-14 items-center gap-3 px-4 py-2.5 ${first ? '' : 'border-t border-base-content/10'}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-1.5 font-medium text-base-content">
          {state === 'inIs' && (
            <Check size={16} className="mt-1 flex-shrink-0 text-success" aria-hidden />
          )}
          {state === 'picked' && (
            <Clock size={16} className="mt-1 flex-shrink-0 text-info" aria-hidden />
          )}
          <span className="line-clamp-2">{subject.name}</span>
        </div>
        <div className="text-xs text-base-content/70">
          {subject.code}
          {subject.faculty ? ` · ${subject.faculty}` : ''} ·{' '}
          {t('registration.credits', { count: subject.credits })}
          {status ? ` · ${status}` : ''}
          {note ? ` · ${note}` : ''}
        </div>
        <SubjectFacts subject={subject} />
      </div>
      {state === 'passed' ? (
        <span className="badge flex-shrink-0 gap-1 border-0 bg-success/15 font-semibold text-base-content">
          <Check size={13} className="text-success" aria-hidden />
          {t('registration.zamPassed')}
        </span>
      ) : state === 'inIs' ? (
        archRow?.rowId ? (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className={`${action} btn-ghost text-base-content`}
          >
            {t('registration.remove')}
          </button>
        ) : (
          <span className="max-w-28 flex-shrink-0 text-right text-xs text-base-content/70">
            {t('registration.cannotRemove')}
          </span>
        )
      ) : state === 'picked' ? (
        <button
          type="button"
          onClick={() => remove(subject.code)}
          className={`${action} btn-ghost text-base-content`}
        >
          {t('registration.remove')}
        </button>
      ) : (
        <button type="button" onClick={() => add(subject)} className={`${action} btn-outline`}>
          {t('registration.add')}
        </button>
      )}
      {confirm && archRow && <RemoveArchSheet row={archRow} onClose={() => setConfirm(false)} />}
    </div>
  );
}
