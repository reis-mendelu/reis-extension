import type { ExamSection, ExamTerm } from '../../types/exams';
import { useTranslation } from '../../hooks/useTranslation';
import { termBlockReasons } from '../../utils/exams/blockReasons';
import {
  longBlockReason,
  shortBlockReason,
  shortBlockReasons,
} from '../../utils/exams/blockReasonText';

/**
 * The desktop tile's word for a term that cannot be taken: IS's reason when
 * reIS read it ("Nemáš zápočet", the full sentence on hover), otherwise the
 * old uppercase label (NELZE SE PŘIHLÁSIT / UZAVŘENO) beside IS's link.
 */
export function TermBlockedLabel({
  term,
  section,
  fallback,
  compact = false,
}: {
  term: ExamTerm;
  section?: ExamSection;
  fallback: string;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const reasons = termBlockReasons(term, section);
  if (reasons.length > 0)
    return (
      <span
        data-testid="tile-block-reason"
        title={reasons.map((r) => longBlockReason(t, r)).join(' ')}
        className={`${compact ? 'text-[10px]' : 'text-[11px]'} font-semibold text-base-content/70`}
      >
        {reasons.length === 1 ? shortBlockReason(t, reasons[0]!) : shortBlockReasons(t, reasons)}
      </span>
    );
  return (
    <span
      className={`${compact ? 'text-[9px]' : 'text-[10px]'} font-bold opacity-30 uppercase tracking-wider`}
    >
      {fallback}
    </span>
  );
}
