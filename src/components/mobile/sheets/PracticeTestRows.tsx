import { ChevronRight, PenLine } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { trackFeatureSignal } from '../../../api/featureUsage';
import { accessiblePracticeTests } from '../../SubjectsPanel/practiceTests';

/**
 * A subject's open practice tests on the phone's subject sheet, under the
 * teachers: the extension's záznamník line has shown them for years (a
 * "1 Cvičný test" chip), the phone never did, though it syncs the same list.
 *
 * One row per test, named as IS names it (an e-osnova can be "Textbook"), so
 * nothing says "test" about a thing IS calls something else. A plain
 * `target="_blank"` link: on Capacitor `mobile/openExternal` turns it into the
 * in-app WebView that holds the IS session.
 */
export function PracticeTestRows({ subjectId }: { subjectId: string | undefined }) {
  const { t } = useTranslation();
  const all = useAppStore((s) => s.cvicneTests);
  const tests = accessiblePracticeTests(all, subjectId);
  if (tests.length === 0) return null;
  return (
    <div className="mx-4 mb-2 flex-shrink-0 overflow-hidden rounded-xl border border-base-content/10">
      {tests.map((test, i) => (
        <a
          key={test.url}
          href={test.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void trackFeatureSignal('practice_test_opened')}
          className={`flex min-h-11 items-center gap-2 px-3 py-1.5 active:bg-base-200 ${i > 0 ? 'border-t border-base-content/10' : ''}`}
        >
          <PenLine size={16} className="flex-shrink-0 text-[var(--tone-primary)]" aria-hidden />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium text-base-content">{test.name}</span>
            <span className="text-xs text-base-content/70">{t('deadlines.cvicnyTest')}</span>
          </span>
          <ChevronRight size={16} className="text-base-content/50" aria-hidden />
        </a>
      ))}
    </div>
  );
}
