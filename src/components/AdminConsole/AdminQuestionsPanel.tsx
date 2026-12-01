import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { QuestionForm } from './QuestionForm';
import { QuestionResultsCard } from './QuestionResultsCard';
import { IsNoticesPanel } from './IsNoticesPanel';
import { MenzaHoursPanel } from './MenzaHoursPanel';
import { StudyAidsPanel } from './StudyAidsPanel';

/**
 * "Otázky" (reis_admin only, on both console layouts): write a question for
 * Novinky and read every question's results. The tab loads the list on open,
 * as Statistiky does.
 */
export function AdminQuestionsPanel() {
  const { t } = useTranslation();
  const list = useAppStore((s) => s.adminQuestions);
  const loading = useAppStore((s) => s.adminQuestionsLoading);
  const [writing, setWriting] = useState(false);

  return (
    <div data-testid="admin-questions" className="flex flex-col gap-3">
      {writing ? (
        <QuestionForm onDone={() => setWriting(false)} />
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-sm self-start"
          onClick={() => setWriting(true)}
        >
          <Plus size={14} aria-hidden />
          {t('admin.questions.new')}
        </button>
      )}
      <p className="text-xs text-base-content/70">{t('admin.questions.devices')}</p>
      {list === null && !loading && (
        <p className="text-sm text-base-content/70">{t('admin.questions.loadError')}</p>
      )}
      {list?.length === 0 && (
        <p className="text-sm text-base-content/70">{t('admin.questions.empty')}</p>
      )}
      {list?.map((q) => (
        <QuestionResultsCard key={q.id} q={q} />
      ))}
      {/* Also Novinky content, so it lives on the same page rather than a
          sixth tab; one component, so both console layouts have it. */}
      <div className="mt-4 border-t border-base-300 pt-4">
        <IsNoticesPanel />
      </div>
      {/* Also something students are shown, set the same way, in the same tab. */}
      <div className="mt-4 border-t border-base-300 pt-4">
        <StudyAidsPanel />
      </div>
      {/* And the canteens' opening hours: students see them in the Jídelníček. */}
      <div className="mt-4 border-t border-base-300 pt-4">
        <MenzaHoursPanel />
      </div>
    </div>
  );
}
