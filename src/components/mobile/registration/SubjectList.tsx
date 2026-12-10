import { AlertTriangle } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { isOverLimit } from '../../../api/registration/exemption';
import type { ArchRow } from '../../../api/registration/types';
import { CSA_CREDIT_CODES, csaSportByCode } from '../../../data/csaSports';
import { archStatus } from '../../../services/registration/archStatus';
import { ArchExemptionNote } from './ArchExemptionNote';
import type { ShownArchRow } from './exemptionChip';
import { usePrereqInProgress } from './usePrereqInProgress';
import { StateChip, card, sectionTitle } from './PhaseParts';

const isCredit = (code: string) => (CSA_CREDIT_CODES as readonly string[]).includes(code);

interface Props {
  title: string;
  rows: ShownArchRow[];
  /** The removal confirm (RemoveArchSheet): a subject in IS never goes without it. */
  onRemove: (row: ArchRow) => void;
  /** The plan group a code belongs to, so Vybrat jiný opens that group's screen. */
  groupOf: (code: string) => number | null;
}

/**
 * Subjects in IS, each with IS's state (P3b "V pořádku", P4 "Tvé předměty"):
 * "✓ v IS", "Za limitem N" with Požádat o výjimku, the žádost's state, or IS's
 * reason. No queue places (rule 8). A refused žádost gets Vybrat jiný and
 * Odebrat together (rule 7); every other row has its own Odebrat whenever IS
 * gives the row a remove box, a povinný one included, and says so when IS
 * gives none (Dominik 2026-12-10). The sport's credit is a "+1 kr." on its
 * sport, not a row of its own.
 */
export function SubjectList({ title, rows, onRemove, groupOf }: Props) {
  const { t } = useTranslation();
  const openAdd = useAppStore((s) => s.openRegistrationAdd);
  const prereqOf = usePrereqInProgress();
  const credit = rows.filter((r) => isCredit(r.code)).reduce((n, r) => n + r.credits, 0);
  const shown = rows.filter((r) => !isCredit(r.code));
  // The credit goes with a sport that is in: one turned down does not earn it.
  const sports = credit > 0 ? shown.filter((r) => csaSportByCode(r.code)) : [];
  const sportWithCredit = sports.find((r) => archStatus(r) === 'inIs') ?? sports[0];
  return (
    <section data-testid="registration-subjects" className={`${card} px-4 pt-3`}>
      <h2 className={`${sectionTitle} flex justify-between border-b border-base-content/10 pb-2`}>
        <span>{title}</span>
        <span className="font-normal">{shown.length}</span>
      </h2>
      <ul>
        {shown.map((row) => {
          const prereq = prereqOf(row);
          const status = prereq ? 'inIs' : archStatus(row);
          const over =
            status !== 'inIs' && row.met === false && isOverLimit(row, row.limit, row.rank);
          const group = groupOf(row.code);
          return (
            <li
              key={row.code}
              data-testid="registration-arch-row"
              className="flex flex-col gap-1 border-t border-base-content/10 py-3 first:border-t-0"
            >
              <div className="flex min-h-8 items-center gap-2">
                <span className="min-w-0 flex-1 text-base text-base-content">{row.name}</span>
                {row === sportWithCredit && (
                  <span className="rounded-full bg-base-200 px-2.5 py-0.5 text-sm font-semibold text-base-content">
                    {t('registration.creditPill', { count: credit })}
                  </span>
                )}
                {(status === 'inIs' || status === 'waiting' || status === 'rejected') && (
                  <StateChip kind={status} />
                )}
              </div>
              {prereq && (
                <p className="text-sm text-base-content/70">
                  {t('registration.prereqInProgress', { name: prereq })}
                </p>
              )}
              {status === 'waiting' && over && (
                <p className="flex items-center gap-1.5 text-sm text-base-content">
                  <AlertTriangle size={14} className="text-warning" aria-hidden />
                  {row.limit !== null
                    ? t('registration.rowOverLimit', { limit: row.limit })
                    : t('registration.rowOverLimitNoLimit')}
                </p>
              )}
              {(status === 'overLimit' || status === 'isReason') && !prereq && (
                <ArchExemptionNote row={row} />
              )}
              {status === 'rejected' && (
                <>
                  <p className="text-sm text-base-content/80">{t('registration.rowRejected')}</p>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => (group === null ? openAdd() : openAdd(group))}
                      className="btn btn-outline min-h-11 px-5"
                    >
                      {t('registration.pickOther')}
                    </button>
                    {row.rowId && (
                      <button
                        type="button"
                        onClick={() => onRemove(row)}
                        className="link min-h-11 text-base font-medium text-base-content/80"
                      >
                        {t('registration.remove')}
                      </button>
                    )}
                  </div>
                </>
              )}
              {status !== 'rejected' && <RemoveLine row={row} onRemove={onRemove} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Odebrat under a subject in IS, through the removal confirm; IS's refusal in words otherwise. */
function RemoveLine({ row, onRemove }: { row: ArchRow; onRemove: (row: ArchRow) => void }) {
  const { t } = useTranslation();
  return row.rowId ? (
    <button
      type="button"
      onClick={() => onRemove(row)}
      className="link -my-1 min-h-11 self-start text-sm font-medium text-base-content/80"
    >
      {t('registration.remove')}
    </button>
  ) : (
    <p className="text-xs text-base-content/70">{t('registration.cannotRemove')}</p>
  );
}
