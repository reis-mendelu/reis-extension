import { CircleAlert, Clock, CircleX } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { isOverLimit } from '../../../api/registration/exemption';
import type { ArchRow } from '../../../api/registration/types';
import { exemptionChip, type ShownArchRow, type Tone } from './exemptionChip';

const CHIP: Record<Tone, string> = {
  info: 'bg-info/15 text-[var(--tone-info)]',
  success: 'bg-success/15 text-[var(--tone-success)]',
  error: 'bg-error/15 text-[var(--tone-error)]',
};

export function ExemptionChip({ row }: { row: ArchRow }) {
  const { t } = useTranslation();
  const chip = exemptionChip(row);
  if (!chip) return null;
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${CHIP[chip.tone]}`}>
      {t(chip.key)}
    </span>
  );
}

/** "9. 12" from IS's "09.12.2026"; the copy adds the closing dot. */
const shortDate = (d: string) => {
  const [day, month] = d.split('.').map((x) => parseInt(x, 10));
  return day && month ? `${day}. ${month}` : d;
};

const line = 'flex w-full items-start gap-1.5 text-sm text-base-content';

/**
 * What a red row says (mockup 10a) and what a sent žádost says (10c). The
 * button is for the limit case only (decision 1): IS says an unmet prerequisite
 * is no reason, so any other reason is shown in IS's words.
 */
export function ArchExemptionNote({
  row,
  prereq = null,
}: {
  row: ShownArchRow;
  /** A prerequisite the student is taking now (usePrereqInProgress): a calm line. */
  prereq?: string | null;
}) {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.openExemption);
  const openAdd = useAppStore((s) => s.openRegistrationAdd);
  const ex = row.exemption;

  if (row.pending)
    return (
      <p className={line}>
        <Clock size={15} aria-hidden className="mt-0.5 shrink-0 text-[var(--tone-info)]" />
        <span>{t('registration.exemption.pending')}</span>
      </p>
    );
  if (ex?.kind === 'waiting')
    return (
      <p className={line}>
        <Clock size={15} aria-hidden className="mt-0.5 shrink-0 text-[var(--tone-info)]" />
        <span>
          {ex.sentOn
            ? t('registration.exemption.waiting', { date: shortDate(ex.sentOn) })
            : t('registration.exemption.waitingNoDate')}
        </span>
      </p>
    );
  if (ex?.kind === 'approved') return null;
  if (ex?.kind === 'rejected')
    return (
      <div className="flex w-full flex-col items-start gap-1">
        <p className={line}>
          <CircleX size={15} aria-hidden className="mt-0.5 shrink-0 text-[var(--tone-error)]" />
          <span>{t('registration.exemption.rejected')}</span>
        </p>
        <button
          type="button"
          onClick={() => openAdd()}
          className="btn btn-ghost btn-sm min-h-11 px-0 text-sm font-semibold text-base-content underline"
        >
          {t(
            row.faculty === 'CSA'
              ? 'registration.exemption.otherSport'
              : 'registration.exemption.otherSubject'
          )}
        </button>
      </div>
    );
  if (ex?.kind === 'other')
    return <p className={line}>{t('registration.isReason', { reason: ex.label })}</p>;

  if (row.met !== false) return null;
  if (prereq)
    return (
      <p className="w-full text-sm text-base-content/70">
        {t('registration.prereqInProgress', { name: prereq })}
      </p>
    );
  if (!isOverLimit(row, row.limit, row.rank))
    return (
      <p className={line}>
        {row.reasons.length
          ? t('registration.isReason', { reason: row.reasons.join(' ') })
          : t('registration.exemption.notMet')}
      </p>
    );
  return (
    <div className="flex w-full flex-col items-start gap-2">
      <p className={line}>
        <CircleAlert size={15} aria-hidden className="mt-0.5 shrink-0 text-[var(--tone-error)]" />
        <span>
          {row.limit !== null && row.rank !== null
            ? t('registration.exemption.overLimit', { limit: row.limit, rank: row.rank })
            : t('registration.exemption.overLimitNoNumbers')}
        </span>
      </p>
      {ex?.kind === 'available' && (
        <button
          type="button"
          onClick={() => void open(row)}
          className="btn btn-outline btn-sm min-h-11 px-4"
        >
          {t('registration.exemption.request')}
        </button>
      )}
    </div>
  );
}
