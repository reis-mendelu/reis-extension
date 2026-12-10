import { useTranslation } from '../../../hooks/useTranslation';
import { pluralSuffix } from '../../../utils/plural';
import type { ArchRow } from '../../../api/registration/types';
import { groupOfCode, sendResult } from '../../../services/registration/sendResult';
import { withSent } from './exemptionChip';
import { pragueClock } from './format';
import { AddEntry } from './AddEntry';
import { PhaseHeading } from './PhaseParts';
import { ResultDonut } from './ResultDonut';
import { ResultTodos } from './ResultTodos';
import { SubjectList } from './SubjectList';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

/**
 * Odesláno (mockup P3b): what the send got in, what is left as numbered to-dos
 * with one action each, and what is fine. Adding goes out at once (rule 11).
 */
export function ResultPhase({
  view,
  onRemoveArch,
}: {
  view: View;
  onRemoveArch: (row: ArchRow) => void;
}) {
  const { t, language } = useTranslation();
  const { r } = view;
  const result = sendResult({
    added: r.added,
    refused: r.refused,
    arch: view.arch,
    needs: view.needs,
  });
  const n = result.todos.length;
  return (
    <>
      <PhaseHeading
        title={
          r.sentAt !== null
            ? t('registration.resultTitle', { time: pragueClock(r.sentAt) })
            : t('registration.resultTitleNoTime')
        }
        sub={
          n > 0
            ? t(`registration.resultSub${pluralSuffix(language, n)}`, { count: n })
            : t('registration.resultAllIn')
        }
      />
      {result.sent > 0 && <ResultDonut result={result} refused={r.refused.length} />}
      <ResultTodos todos={result.todos} needs={view.needs} />
      {result.ok.length > 0 && (
        <SubjectList
          title={t('registration.okTitle')}
          rows={result.ok.map((a) => withSent(a, r.exemptionSent))}
          onRemove={onRemoveArch}
          groupOf={(code) => groupOfCode(view.needs, code)}
        />
      )}
      <AddEntry label={t('registration.addOtherNow')} />
    </>
  );
}
