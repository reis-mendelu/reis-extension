import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { SubjectStatus } from '@/types/studyPlan';
import { useTranslation } from '@/hooks/useTranslation';

/** Rows rendered per step: a free-elective group can list over a thousand. */
export const GROUP_OPTIONS_PAGE = 30;

interface GroupOptionsProps {
  options: SubjectStatus[];
  renderRow: (subject: SubjectStatus) => ReactNode;
}

/**
 * A group's other options, folded: the subjects the student could still pick
 * (VŠE's InSIS lists them behind "Zobrazit všechny předměty skupiny"). Nothing
 * is rendered until it is opened, and then only a page at a time.
 */
export function GroupOptions({ options, renderRow }: GroupOptionsProps) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(0);
  const open = shown > 0;
  const rest = options.length - shown;

  return (
    <div className="px-2 pt-1 pb-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setShown(open ? 0 : GROUP_OPTIONS_PAGE)}
        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-base-content/70 hover:bg-base-200 hover:text-base-content"
      >
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
        <span>{t('subjects.groupOptions', { count: options.length })}</span>
      </button>
      {open && (
        <div className="mt-0.5 flex flex-col gap-0.5">
          {options.slice(0, shown).map(renderRow)}
          {rest > 0 && (
            <button
              type="button"
              onClick={() => setShown((n) => n + GROUP_OPTIONS_PAGE)}
              className="btn btn-ghost btn-xs self-start text-base-content/70"
            >
              {t('subjects.groupOptionsMore', { count: rest })}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
