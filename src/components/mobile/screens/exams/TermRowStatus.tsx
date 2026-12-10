import type { ExamSection, ExamTerm } from '../../../../types/exams';
import { useTranslation } from '../../../../hooks/useTranslation';
import { formatOpensAtBare } from '../../../../utils/mobile/examOpening';
import { parseRegistrationStart } from '../../../../utils/termUtils';
import { isJustOpened } from '../../../../utils/exams/registrationOpening';
import { isTermBlocked, type BlockReason } from '../../../../utils/exams/blockReasons';
import { TermBlockedStatus } from './TermBlockedStatus';

export interface TermRowStatusProps {
  term: ExamTerm;
  section: ExamSection;
  now: Date;
  /** The student is registered on THIS term. */
  isRegHere: boolean;
  isProcessing: boolean;
  onRegister: (section: ExamSection, termId: string) => void;
  /** What the card already says once for all its terms: the row adds only the rest. */
  boxedReasons?: BlockReason[];
}

/**
 * A term row's trailing slot: its one answer to "can I act on this?" — your
 * term, closed, IS's reason it cannot be taken, full, register, or when it
 * opens. Nothing at all only where none of those is true.
 */
export function TermRowStatus({
  term,
  section,
  now,
  isRegHere,
  isProcessing,
  onRegister,
  boxedReasons,
}: TermRowStatusProps) {
  const { t } = useTranslation();
  const isFull = term.full || !!(term.capacity && term.capacity.occupied >= term.capacity.total);
  // Only a start date still ahead of `now` says "opens later". A past one is
  // registration that already opened — and closed — which is a different fact
  // and must not be dressed up as this one.
  const opensAt = term.registrationStart ? parseRegistrationStart(term.registrationStart) : null;
  // The minute after it passes counts too: the opening is behind us but IS has
  // not shown the register link yet (the screen is asking it again). The label
  // stays, rather than a blank slot or "UZAVŘENO"; only IS's link makes a button.
  const opensLater =
    !term.canRegisterNow &&
    opensAt &&
    (opensAt.getTime() > now.getTime() || isJustOpened(term, now));
  // Registration is over. The desktop tile marks this "UZAVŘENO" and greys the
  // whole tile; the row used to leave its slot empty, which reads as "nothing
  // to say here" rather than "too late".
  const regEnd = term.registrationEnd ? parseRegistrationStart(term.registrationEnd) : null;
  const isClosed = !!regEnd && regEnd.getTime() < now.getTime();

  return isRegHere ? (
    <span className="flex-shrink-0 text-sm font-bold text-[var(--tone-success)]">
      {t('mobile.exams.yourTerm')}
    </span>
  ) : isClosed ? (
    <span className="flex-shrink-0 text-sm font-semibold text-base-content/60">
      {t('mobile.exams.closed')}
    </span>
  ) : isTermBlocked(term, now, section) ? (
    // IS will not take this student here: its reasons, minus those the card
    // already says once for every term (BlockReasonBox).
    <TermBlockedStatus term={term} section={section} boxed={boxedReasons} />
  ) : isFull ? (
    <span className="flex-shrink-0 text-sm font-semibold text-base-content/60">
      {t('mobile.exams.full')}
    </span>
  ) : term.canRegisterNow ? (
    <button
      type="button"
      onClick={() => onRegister(section, term.id)}
      disabled={isProcessing}
      className="min-h-11 flex-shrink-0 rounded-lg bg-primary/15 px-4 text-sm font-bold text-[var(--tone-primary)] disabled:opacity-50"
    >
      {t('mobile.exams.register')}
    </button>
  ) : opensLater ? (
    // Two lines, not one. The sentence on a single line is 152px wide on a
    // 375px screen — it ate the room name and cut the time mid-digit
    // ("po 9. 11. · 10:2…"). Stacked, it is about as wide as the register
    // button that will replace it, which is the point of the slot.
    <span className="flex flex-shrink-0 flex-col items-end leading-tight text-[var(--tone-warning)]">
      <span className="whitespace-nowrap text-2sm">{t('mobile.exams.opensAtLabel')}</span>
      <span className="whitespace-nowrap text-2sm font-medium">{formatOpensAtBare(opensAt)}</span>
    </span>
  ) : null;
}
