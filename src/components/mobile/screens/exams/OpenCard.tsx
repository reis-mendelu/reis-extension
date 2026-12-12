import { useTranslation } from '../../../../hooks/useTranslation';
import { pluralSuffix } from '../../../../utils/plural';
import { getSectionState } from '../../../ExamPanel/utils';
import type { OpenExam } from '../../../../utils/mobile/examRows';
import type { ExamSection } from '../../../../types/exams';
import { ExamRowCard, type ExamAccent } from './ExamRowCard';
import { TermRow } from './TermRow';
import { bookableFirst } from '../../../ExamPanel/utils';
import { AttemptBadgeLegend } from './AttemptBadgeLegend';
import { SectionMore } from './SectionMore';
import { BlockReasonBox } from './BlockReasonBox';
import { isSectionBlocked, sharedSectionReasons } from '../../../../utils/exams/blockReasons';
import { shortBlockReasons } from '../../../../utils/exams/blockReasonText';

export interface OpenCardProps {
  row: OpenExam;
  /** The store's clock, so the free-slot count and the tests agree on "now". */
  now: Date;
  expanded: boolean;
  onToggle: () => void;
  isProcessing: boolean;
  onRegister: (section: ExamSection, termId: string) => void;
  /** Grey for the "Nelze se přihlásit" group; blue otherwise. */
  accent?: ExamAccent;
}

/**
 * A section with slots the student can actually take.
 *
 * Sections whose registration has not opened are NOT here — they are their own
 * group above this one (see `NotYetOpenCard` and `utils/mobile/examOpening`),
 * because a count of "open slots" that includes things nobody can book is not a
 * count of anything.
 */
export function OpenCard({
  row,
  now,
  expanded,
  onToggle,
  isProcessing,
  onRegister,
  accent = 'info',
}: OpenCardProps) {
  const { t, language } = useTranslation();
  const state = getSectionState(row.section, now);
  const openCount = state.type === 'open' ? state.openCount : 0;
  // Nothing here can be taken: IS's reason where the free-seat count would be,
  // and said once at the top when every term shares it.
  const blocked = isSectionBlocked(row.section, now);
  const shared = blocked ? sharedSectionReasons(row.section, now) : null;
  // A sentence reIS does not know is too long for the one-line slot: the box says it.
  const sayable = shared?.every((r) => r.kind !== 'unknown') ? shared : null;
  // Each term says its own short reason ("Nemáš zápočet"), and the header a
  // lock: one box over the rows read as a banner nobody tied to a term
  // (Dominik, 12. 12.). The box stays only for a shared sentence reIS has no
  // short form for, which would otherwise repeat in full under every row.
  // Only that sentence: a known reason shared with it stays on each row.
  const unknownShared = sayable ? [] : (shared ?? []).filter((r) => r.kind === 'unknown');
  const boxed = unknownShared.length > 0 ? unknownShared : null;
  // Without one shared reason the group's own title ("Nelze se přihlásit")
  // already says it; the rows say theirs.
  const primaryMeta = blocked
    ? sayable
      ? shortBlockReasons(t, sayable)
      : ''
    : openCount > 0
      ? `${openCount} ${t('exams.available')}`
      : '';
  return (
    <ExamRowCard
      title={row.subjectName}
      subtitle={row.sectionName}
      accent={accent}
      primaryMeta={primaryMeta}
      primaryTone={blocked ? 'muted' : 'accent'}
      lockedLabel={blocked ? t('mobile.exams.cannotRegister') : undefined}
      secondaryMeta={t(
        `mobile.exams.termCount${pluralSuffix(language, row.section.terms.length)}`,
        {
          count: row.section.terms.length,
        }
      )}
      expanded={expanded}
      onToggle={onToggle}
    >
      {/* One "Více" for the card; the rows open nothing and say inline until
          when they take registrations, as under a registered card. */}
      {boxed && <BlockReasonBox reasons={boxed} termCount={row.section.terms.length} />}
      <SectionMore section={row.section} />
      {bookableFirst(row.section.terms).map((term) => (
        <TermRow
          key={term.id}
          term={term}
          section={row.section}
          showDetails={false}
          now={now}
          isProcessing={isProcessing}
          onRegister={onRegister}
          boxedReasons={boxed ?? undefined}
        />
      ))}
      <AttemptBadgeLegend terms={row.section.terms} />
    </ExamRowCard>
  );
}
