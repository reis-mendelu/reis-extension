import { Check, Plane } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import { remainingOf, type ZameraniCard } from '../../../services/registration/zameraniCards';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';
import { iconDot } from './WaitingPicksCard';

/**
 * One zaměření (mockup P1b, rules 3 and 6), only a way to find subjects. A
 * tap on the card selects it (the choice Studijní plán keeps too) and adds
 * nothing; its subjects are added one by one with Přidat, or all at once with
 * "Přidat zbývající N" (Dominik 2026-12-10: a tap must never add). Deselecting
 * removes nothing either: each subject says Odebrat.
 */
export function ZameraniCardView({ card }: { card: ZameraniCard }) {
  const { t, language } = useTranslation();
  const toggle = useAppStore((s) => s.toggleZameraniPick);
  const add = useAppStore((s) => s.addRegistrationPick);
  const remaining = remainingOf(card);
  const sub = card.mobility
    ? t('registration.zamMobilitySub')
    : card.rows.length === 0
      ? t('registration.zamNothingNow')
      : t(`registration.zamCardSub${pluralSuffix(language, card.rows.length)}`, {
          count: card.rows.length,
          credits: card.credits,
        });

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
        onClick={() => toggle(card.key)}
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
      </button>
      {card.rows.map((row) => (
        <RegistrationSubjectRow
          key={row.subject.code}
          subject={row.subject}
          passed={row.state === 'passed'}
        />
      ))}
      {card.chosen && remaining.length > 1 && (
        <div className="border-t border-base-content/10 px-4 py-2.5">
          <button
            type="button"
            onClick={() => remaining.forEach((s) => add(s))}
            className="btn btn-outline btn-sm min-h-11 w-full"
          >
            {t('registration.addRemaining', { count: remaining.length })}
          </button>
        </div>
      )}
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
