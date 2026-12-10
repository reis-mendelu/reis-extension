import { CircleX, Clock, AlertTriangle } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { pluralSuffix } from '../../../utils/plural';
import type { ArchRow } from '../../../api/registration/types';
import {
  archStatus,
  sortByStatus,
  type ArchStatus,
} from '../../../services/registration/archStatus';
import { groupOfCode, type ResultTodo } from '../../../services/registration/sendResult';
import { withSent } from './exemptionChip';
import { usePrereqInProgress } from './usePrereqInProgress';
import { AddEntry } from './AddEntry';
import { PhaseHeading } from './PhaseParts';
import { ResultTodos } from './ResultTodos';
import { RozvrhCard } from './RozvrhCard';
import { SubjectList } from './SubjectList';
import { iconDot } from './WaitingPicksCard';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

const TONE = {
  error: { box: 'border-error/60', dot: 'bg-error/15 text-error', Icon: CircleX },
  warning: { box: 'border-warning/60', dot: 'bg-warning/20 text-warning', Icon: AlertTriangle },
  info: { box: 'border-info/60', dot: 'bg-info/15 text-info', Icon: Clock },
};

/**
 * V pořadí (mockup P4a, P4b): what is in IS, each subject with IS's own state.
 * The one thing left, if any, sits on top; its action is at the subject. Never
 * a place in the queue (rule 8). Adding goes out at once (rule 11).
 */
export function QueuePhase({
  view,
  onRemoveArch,
}: {
  view: View;
  onRemoveArch: (row: ArchRow) => void;
}) {
  const { t, language } = useTranslation();
  const prereqOf = usePrereqInProgress();
  const rows = sortByStatus(view.arch.map((a) => withSent(a, view.r.exemptionSent)));
  const of = (s: ArchStatus) => rows.filter((a) => !prereqOf(a) && archStatus(a) === s);
  const rejected = of('rejected');
  const over = of('overLimit');
  const waiting = of('waiting');
  const isReason = of('isReason');
  const missing: ResultTodo[] = view.missing.map((need) => ({ kind: 'missing', need }));
  const fix = rejected.length + over.length + isReason.length + missing.length;
  const sub = rejected.length
    ? 'fixSubRejected'
    : over.length
      ? 'fixSubOver'
      : isReason.length
        ? 'fixSubIs'
        : missing.length
          ? 'fixSubMissing'
          : waiting.length
            ? 'queueSubWaiting'
            : 'queueSubDone';
  const top = rejected[0]
    ? { tone: TONE.error, title: 'cardRejectedTitle', body: 'cardRejectedBody', row: rejected[0] }
    : over[0]
      ? { tone: TONE.warning, title: 'cardOverTitle', body: 'cardOverBody', row: over[0] }
      : !fix && waiting[0]
        ? { tone: TONE.info, title: 'cardWaitingTitle', body: 'cardWaitingBody', row: waiting[0] }
        : null;
  return (
    <>
      <PhaseHeading
        title={
          fix > 0
            ? t(`registration.fixTitle${pluralSuffix(language, fix)}`, { count: fix })
            : t('registration.queueTitle')
        }
        sub={t(`registration.${sub}`)}
      />
      {top && (
        <div
          data-testid="registration-queue-top"
          className={`flex flex-shrink-0 items-center gap-4 rounded-2xl border-2 bg-base-100 px-4 py-4 ${top.tone.box}`}
        >
          <span className={`${iconDot} size-12 ${top.tone.dot}`}>
            <top.tone.Icon size={22} aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-base-content">
              {t(`registration.${top.title}`, { name: top.row.name })}
            </div>
            <div className="text-sm text-base-content/70">{t(`registration.${top.body}`)}</div>
          </div>
        </div>
      )}
      <ResultTodos todos={missing} needs={view.needs} />
      <SubjectList
        title={t('registration.yourSubjects')}
        rows={rows}
        onRemove={onRemoveArch}
        groupOf={(code) => groupOfCode(view.needs, code)}
      />
      <AddEntry label={t('registration.addOtherNow')} />
      <RozvrhCard />
    </>
  );
}
