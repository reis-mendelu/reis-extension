import { useState } from 'react';
import { ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useAppStore } from '../../../../store/useAppStore';
import { PersonaUnavailable } from '../../../Impersonation/PersonaUnavailable';
import { percentileStanding } from '../../../../api/studyComparison';
import type { StudyStats, StudyComparison } from '../../../../types/studyPlan';

interface AverageAccordionProps {
  studyStats: StudyStats | null;
  comparison: StudyComparison | null;
}

// IS Mendelu grade averages use a Czech decimal comma (lower is better).
// IS prints 0,00 where there is no average yet; no row is shown for it.
function formatGpa(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

// Body-size labels, values at most one step up (both 15px on a phone, 14/15 on
// a tablet): `text-base` is 17px on a phone (index.css), which set these rows
// above the card's own 15px title and every card around it.
function AverageRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 border-t border-base-300/60 py-2 first:border-t-0">
      <span className="min-w-0 truncate text-sm text-base-content/70">{label}</span>
      <span className="flex-1 border-b border-dotted border-base-300" />
      <span className="flex-shrink-0 font-display text-md font-semibold tabular-nums text-base-content">
        {value}
      </span>
    </div>
  );
}

/**
 * Collapsible study-average section: the three GPA figures (this semester,
 * whole degree, weighted) plus the year-group standing line. Collapsed by
 * default — local `open` state only, nothing persisted.
 */
export function AverageAccordion({ studyStats, comparison }: AverageAccordionProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // A persona has no averages or submission boxes in IS; vanishing read as
  // "none yet". One note for both: the boxes card sits beside this one.
  const impersonating = useAppStore((s) => s.impersonation != null);

  const hasAverages =
    !!studyStats &&
    [studyStats.currentSemester.gpa, studyStats.gpaTotal, studyStats.weightedGpaTotal].some(
      (v) => v > 0
    );
  const standing = comparison ? percentileStanding(comparison.percentile) : null;

  if (impersonating)
    return <PersonaUnavailable what="averagesAndBoxes" className="flex-shrink-0" />;
  if (!hasAverages && !standing) return null;

  return (
    <div className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3.5"
      >
        {/* The same type as the "Studijní plán" row directly below, not the
            uppercase group-heading style: the two are siblings in one stack,
            and setting them differently made them look like different kinds of
            thing rather than two ways into the same subject data. */}
        <span className="text-md font-medium">{t('mobile.subjects.average')}</span>
        {open ? (
          <ChevronUp size={14} className="flex-shrink-0 text-base-content/50" />
        ) : (
          <ChevronDown size={14} className="flex-shrink-0 text-base-content/50" />
        )}
      </button>
      {open && (
        <div className="flex flex-col px-4 pb-3.5">
          {hasAverages && studyStats && (
            <>
              {/* A row only where IS gave a value: a row of "–" said nothing. */}
              {(
                [
                  ['mobile.subjects.avgSemester', studyStats.currentSemester.gpa],
                  ['mobile.subjects.avgTotal', studyStats.gpaTotal],
                  ['mobile.subjects.avgWeighted', studyStats.weightedGpaTotal],
                ] as const
              ).map(
                ([label, value]) =>
                  value > 0 && <AverageRow key={label} label={t(label)} value={formatGpa(value)} />
              )}
            </>
          )}
          {standing && comparison && (
            <div
              className={`flex items-center gap-2 pt-2 ${hasAverages ? 'border-t border-base-300/60' : ''}`}
            >
              <Trophy size={14} className="flex-shrink-0 text-primary" />
              <span className="text-sm font-medium text-base-content">
                {standing.tier === 'top'
                  ? t('mobile.subjects.topTier', { pct: Math.round(standing.pct) })
                  : t('mobile.subjects.beats', { pct: Math.round(standing.pct) })}
              </span>
            </div>
          )}
          {standing && comparison && (
            <div className="flex items-baseline justify-end gap-2 pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-base-content/60">
                {t('mobile.subjects.rank')}
              </span>
              <span className="font-display text-md font-semibold tabular-nums text-base-content">
                {comparison.rank}. / {comparison.total}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
