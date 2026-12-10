import { Check, Clock, Plane } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import type { ArchRow } from '../../../api/registration/types';
import {
  toAddOnChoose,
  toRemoveOnUnchoose,
  type ZameraniCard,
  type ZameraniRow,
} from '../../../services/registration/zameraniCards';
import { iconDot } from './WaitingPicksCard';

interface Props {
  card: ZameraniCard;
  cards: ZameraniCard[];
  arch: ArchRow[];
  onRemoveArch: (row: ArchRow) => void;
}

/**
 * One zaměření (mockup P1b, rules 3, 4, 6). Tapping it adds only its missing
 * subjects of this semester and deselecting takes its waiting ones away; each
 * subject can be ticked on its own. A subject in IS stays unless removed
 * through the arch-removal confirm; one passed counts and cannot be ticked.
 */
export function ZameraniCardView({ card, cards, arch, onRemoveArch }: Props) {
  const { t, language } = useTranslation();
  const toggle = useAppStore((s) => s.toggleZameraniPick);
  const add = useAppStore((s) => s.addRegistrationPick);
  const remove = useAppStore((s) => s.removeRegistrationPick);

  const choose = () => {
    if (card.chosen) toRemoveOnUnchoose(card, cards).forEach((code) => remove(code));
    else toAddOnChoose(card).forEach((s) => add(s));
    toggle(card.key);
  };
  const tick = (row: ZameraniRow) => {
    if (row.state === 'none') add(row.subject);
    else if (row.state === 'picked') remove(row.subject.code);
    else if (row.state === 'inIs') {
      const a = arch.find((x) => x.code === row.subject.code);
      if (a) onRemoveArch(a);
    }
  };
  const sub = card.mobility
    ? t('registration.zamMobilitySub')
    : card.rows.length === 0
      ? t('registration.zamNothingNow')
      : t(`registration.zamCardSub${pluralSuffix(language, card.rows.length)}`, {
          count: card.rows.length,
          credits: card.credits,
        });
  const incomplete = card.chosen && !card.complete;

  return (
    <section
      data-testid="registration-zamerani-card"
      data-chosen={card.chosen}
      className={`flex-shrink-0 overflow-hidden rounded-2xl bg-base-100 ${
        card.chosen ? 'border-2 border-primary' : 'border border-base-300'
      }`}
    >
      <button
        type="button"
        aria-pressed={card.chosen}
        onClick={choose}
        className={`flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left ${card.chosen ? 'bg-primary/10' : ''}`}
      >
        <span
          aria-hidden
          className={`${iconDot} size-8 border-2 ${card.chosen ? 'border-primary bg-primary text-primary-content' : 'border-base-content/40'}`}
        >
          {card.chosen && <Check size={18} strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold leading-snug text-base-content">
            {card.name}
          </span>
          <span className="block text-sm text-base-content/70">{sub}</span>
        </span>
        {incomplete && (
          <span className="badge flex-shrink-0 border-0 bg-warning/25 font-semibold text-base-content">
            {t('registration.zamIncomplete')}
          </span>
        )}
      </button>
      {card.rows.map((row) => (
        <SubjectTick key={row.subject.code} row={row} onTick={() => tick(row)} />
      ))}
      {card.mobility && (
        <p className="flex items-center gap-3 border-t border-base-content/10 px-4 py-3 text-sm text-base-content/80">
          <Plane size={18} className="flex-shrink-0" aria-hidden />
          {t('registration.zamMobilityBody')}
        </p>
      )}
      {card.later && (
        <p className="border-t border-dashed border-base-content/15 px-4 py-2.5 text-sm text-base-content/70">
          {t('registration.zamLater', {
            semesters: card.later.semesters.join(t('registration.zamLaterJoin')),
            names: card.later.names.join(', '),
          })}
        </p>
      )}
    </section>
  );
}

function SubjectTick({ row, onTick }: { row: ZameraniRow; onTick: () => void }) {
  const { t } = useTranslation();
  const { subject, state } = row;
  const icon =
    state === 'inIs' || state === 'passed' ? (
      <span className={`${iconDot} size-6 bg-success/15 text-success`} aria-hidden>
        <Check size={14} strokeWidth={3} />
      </span>
    ) : state === 'picked' ? (
      <span className={`${iconDot} size-6 bg-info/15 text-info`} aria-hidden>
        <Clock size={14} />
      </span>
    ) : (
      <span className="size-6 flex-shrink-0" aria-hidden />
    );
  return (
    <label
      data-testid="registration-zamerani-subject"
      className="flex min-h-14 items-center gap-3 border-t border-base-content/10 px-4 py-2"
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block text-base-content">{subject.name}</span>
        <span className="block text-xs text-base-content/70">
          {subject.code} · {t('registration.credits', { count: subject.credits })}
          {state === 'inIs' ? ` · ${t('registration.legendInIs')}` : ''}
        </span>
      </span>
      {state === 'passed' ? (
        <span className="badge flex-shrink-0 gap-1 border-0 bg-success/15 font-semibold text-base-content">
          <Check size={13} className="text-success" aria-hidden />
          {t('registration.zamPassed')}
        </span>
      ) : (
        <input
          type="checkbox"
          className={`checkbox size-7 flex-shrink-0 ${state === 'none' ? 'border-base-content/40' : 'checkbox-primary'}`}
          checked={state !== 'none'}
          onChange={onTick}
          aria-label={subject.name}
        />
      )}
    </label>
  );
}
