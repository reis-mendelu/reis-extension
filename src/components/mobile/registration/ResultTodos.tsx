import type { ReactNode } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import type { ResultTodo } from '../../../services/registration/sendResult';
import type { GroupNeed } from '../../../services/registration/requirements';
import { withSent } from './exemptionChip';
import { barMissing, groupLabel } from './needText';
import { StateChip, card, sectionTitle } from './PhaseParts';
import { iconDot } from './WaitingPicksCard';

function Item({
  n,
  tone,
  title,
  children,
}: {
  n: number;
  tone: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3 border-t border-base-content/10 py-3 first:border-t-0">
      <span className={`${iconDot} size-8 text-sm font-bold text-base-content ${tone}`}>{n}</span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="font-semibold text-base-content">{title}</div>
        {children}
      </div>
    </li>
  );
}

const sub = 'text-sm text-base-content/70';

/**
 * "Zbývají ti 2 věci" (P3b): what the send left to the student, numbered, each
 * with its one action. A refusal is about that one subject only (rule 7), in
 * IS's own words, with Vybrat jiný and Zahodit.
 */
export function ResultTodos({ todos, needs }: { todos: ResultTodo[]; needs: GroupNeed[] | null }) {
  const { t, language } = useTranslation();
  const openAdd = useAppStore((s) => s.openRegistrationAdd);
  const openExemption = useAppStore((s) => s.openExemption);
  const dismiss = useAppStore((s) => s.dismissRegistrationRefused);
  const sent = useAppStore((s) => s.registration.exemptionSent);
  if (todos.length === 0) return null;
  const groupName = (i: number | null) => {
    const need = needs?.find((x) => x.index === i);
    return need ? groupLabel(need, t) : '';
  };
  return (
    <section data-testid="registration-todos" className={`${card} px-4 pt-3`}>
      <h2 className={`${sectionTitle} border-b border-base-content/10 pb-2`}>
        {t(`registration.todoTitle${pluralSuffix(language, todos.length)}`, {
          count: todos.length,
        })}
      </h2>
      <ol>
        {todos.map((todo, i) => {
          if (todo.kind === 'overLimit') {
            const row = withSent(todo.row, sent);
            return (
              <Item key={row.code} n={i + 1} tone="bg-warning/20" title={row.name}>
                <p className="text-sm text-base-content">
                  {row.limit !== null
                    ? t('registration.todoOverLimit', { limit: row.limit })
                    : t('registration.todoOverLimitNoLimit')}
                </p>
                {row.exemption?.kind === 'available' && !row.pending ? (
                  <>
                    <p className={sub}>{t('registration.todoOverHint')}</p>
                    <button
                      type="button"
                      onClick={() => void openExemption(row)}
                      className="btn btn-primary mt-1 min-h-11 px-5"
                    >
                      {t('registration.exemption.request')}
                    </button>
                  </>
                ) : row.exemption?.kind === 'waiting' || row.pending ? (
                  <StateChip kind="waiting" />
                ) : null}
              </Item>
            );
          }
          if (todo.kind === 'refused') {
            const { refused: r, group, needed } = todo;
            return (
              <Item key={r.code} n={i + 1} tone="bg-error/15" title={r.name}>
                <p className="text-sm text-base-content">
                  {t('registration.isReason', { reason: r.reason })}
                </p>
                <p className={sub}>
                  {needed
                    ? t('registration.todoRefusedNeeded', { group: groupName(group) })
                    : t('registration.todoRefusedOptional')}
                </p>
                <div className="mt-1 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => (group === null ? openAdd() : openAdd(group))}
                    className="btn btn-outline min-h-11 px-5"
                  >
                    {t('registration.pickOther')}
                  </button>
                  <button
                    type="button"
                    onClick={() => dismiss(r.code)}
                    className="link min-h-11 text-base font-medium text-base-content/80"
                  >
                    {t('registration.discard')}
                  </button>
                </div>
              </Item>
            );
          }
          const { need } = todo;
          return (
            <Item key={`g${need.index}`} n={i + 1} tone="bg-warning/20" title={groupLabel(need, t)}>
              <p className="text-sm text-base-content">{barMissing([need], t, language)}</p>
              <button
                type="button"
                onClick={() => openAdd(need.index)}
                className="btn btn-outline mt-1 min-h-11 px-5"
              >
                {t(
                  need.unit === 'zamerani' ? 'registration.barPickZamerani' : 'registration.barFill'
                )}
              </button>
            </Item>
          );
        })}
      </ol>
    </section>
  );
}
