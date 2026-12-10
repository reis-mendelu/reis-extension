import type { ExamSection, ExamTerm } from '../../../../types/exams';
import { useTranslation } from '../../../../hooks/useTranslation';
import {
  reasonsBeyond,
  termBlockReasons,
  type BlockReason,
} from '../../../../utils/exams/blockReasons';
import { shortBlockReason } from '../../../../utils/exams/blockReasonText';

/**
 * A blocked term row's trailing slot: IS's reasons, one short line each
 * ("Nemáš zápočet", "Už máš jiný termín"). When reIS could not read them,
 * IS's own page one tap away, as before.
 *
 * "Už máš jiný termín" stays text: the switch (Přehodit) needs IS's sign-up
 * link on the target, and a blocked term has none.
 */
export function TermBlockedStatus({
  term,
  section,
  boxed,
}: {
  term: ExamTerm;
  section: ExamSection;
  /** Reasons the card says once for every term (BlockReasonBox): not repeated here. */
  boxed?: BlockReason[];
}) {
  const { t } = useTranslation();
  const reasons = reasonsBeyond(termBlockReasons(term, section), boxed ?? []);
  // The card's box already says everything that stops this term.
  if (boxed?.length && reasons.length === 0) return null;
  // A sentence reIS does not know goes on its own line under the row
  // (TermUnknownReasons): in this slot it squeezed the date at 320px.
  const known = reasons.filter((r) => r.kind !== 'unknown');
  if (known.length > 0)
    return (
      <span
        data-testid="term-block-reason"
        className="flex flex-shrink-0 flex-col items-end text-right text-2sm leading-tight text-base-content/70"
      >
        {known.map((r) => (
          <span key={r.text} className="whitespace-nowrap">
            {shortBlockReason(t, r)}
          </span>
        ))}
      </span>
    );
  if (reasons.length > 0)
    return (
      <span
        data-testid="term-block-reason"
        className="flex-shrink-0 whitespace-nowrap text-2sm text-base-content/70"
      >
        {t('mobile.exams.cannotRegister')}
      </span>
    );
  return (
    <span className="flex flex-shrink-0 flex-col items-end leading-tight">
      <span className="whitespace-nowrap text-2sm text-base-content/60">
        {t('mobile.exams.cannotRegister')}
      </span>
      {term.blockReasonUrl && (
        <a
          href={term.blockReasonUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="whitespace-nowrap text-2sm font-semibold text-base-content underline"
        >
          {t('mobile.exams.whyNot')}
        </a>
      )}
    </span>
  );
}

/** IS's sentences reIS has no short form for, word for word, under the row. */
export function TermUnknownReasons({
  term,
  section,
  boxed,
}: {
  term: ExamTerm;
  section: ExamSection;
  boxed?: BlockReason[];
}) {
  const unknown = reasonsBeyond(termBlockReasons(term, section), boxed ?? []).filter(
    (r) => r.kind === 'unknown'
  );
  if (unknown.length === 0) return null;
  return (
    <p data-testid="term-unknown-reason" className="text-2sm text-base-content/70">
      {unknown.map((r) => r.text).join(' ')}
    </p>
  );
}
