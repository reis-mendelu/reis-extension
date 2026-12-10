import { Check } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import type { ArchRow } from '../../../api/registration/types';
import type { ZameraniSummary } from '../../../services/registration/zameraniCards';
import { ProgressRing } from './ProgressRing';
import { ZameraniCardView } from './ZameraniCardView';

interface Props {
  summary: ZameraniSummary;
  arch: ArchRow[];
  onRemoveArch: (row: ArchRow) => void;
}

/**
 * Povinně volitelné as zaměření (mockup P1b): how many count so far, a slot
 * for each one still to choose, then one card per zaměření.
 */
export function ZameraniPicker({ summary, arch, onRemoveArch }: Props) {
  const { t } = useTranslation();
  const { counted, minimum, cards } = summary;
  const empty = Array.from({ length: Math.max(0, minimum - counted.length) }, (_, i) => i);
  return (
    <>
      <section
        data-testid="registration-zamerani-summary"
        className="flex flex-shrink-0 items-center gap-4 rounded-2xl border border-base-300 bg-base-100 px-4 py-3"
      >
        <ProgressRing have={counted.length} min={minimum} big />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h2 className="font-semibold text-base-content">
            {t('registration.zamSummary', { have: counted.length, min: minimum })}
          </h2>
          {counted.map((c) => (
            <span
              key={c.key}
              className="flex items-center gap-2 rounded-lg bg-primary/15 px-3 py-1.5 text-sm font-semibold text-base-content"
            >
              <Check size={16} className="flex-shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{c.name}</span>
            </span>
          ))}
          {empty.map((i) => (
            <span
              key={i}
              className="rounded-lg border-2 border-dashed border-base-content/20 px-3 py-1.5 text-sm text-base-content/70"
            >
              {t('registration.zamSlot', { n: counted.length + i + 1 })}
            </span>
          ))}
        </div>
      </section>
      {cards.map((card) => (
        <ZameraniCardView
          key={card.key}
          card={card}
          cards={cards}
          arch={arch}
          onRemoveArch={onRemoveArch}
        />
      ))}
    </>
  );
}
