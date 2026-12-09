import { Check } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { normalizeZameraniName } from '../../SubjectsPanel/utils';
import type { Zamerani } from '../../../types/studyPlan';

interface Props {
  zameranis: Zamerani[];
  picks: Set<string>;
  minimum: number;
  onToggle: (normalizedName: string) => void;
  /** Reopened with Změnit: a Hotovo closes it again, once the minimum is met. */
  onDone?: () => void;
}

/** Mockup 2a: pick the zaměření first, inside the group, with IS's description. */
export function ZameraniChooser({ zameranis, picks, minimum, onToggle, onDone }: Props) {
  const { t } = useTranslation();
  const picked = zameranis.filter((z) => picks.has(normalizeZameraniName(z.name))).length;
  return (
    <div data-testid="registration-zamerani-chooser" className="flex flex-col gap-2 px-4 pb-3">
      <p className="text-sm text-base-content/80">
        {t('registration.zameraniPrompt', { count: minimum })}
      </p>
      <p className="text-xs text-base-content/70">
        {t('registration.zameraniPicked', { picked, min: minimum })}
      </p>
      {zameranis.map((z) => {
        const key = normalizeZameraniName(z.name);
        const on = picks.has(key);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(key)}
            className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left ${
              on ? 'border-primary bg-primary/10' : 'border-base-content/15 bg-base-100'
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border ${
                on ? 'border-primary bg-primary text-primary-content' : 'border-base-content/30'
              }`}
              aria-hidden
            >
              {on && <Check size={14} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-base-content">
                {z.name.replace(/^Zaměření:\s*/i, '')}
              </span>
              {z.description && (
                <span className="mt-0.5 block text-xs text-base-content/70">{z.description}</span>
              )}
              {z.subjects.length > 0 && (
                <span className="mt-1 block text-xs text-base-content/70">
                  {z.subjects.map((s) => s.name).join(' · ')}
                </span>
              )}
            </span>
          </button>
        );
      })}
      {onDone && (
        <button
          type="button"
          onClick={onDone}
          disabled={picked < minimum}
          className="btn btn-outline btn-sm min-h-11 self-end px-6"
        >
          {t('registration.done')}
        </button>
      )}
    </div>
  );
}
