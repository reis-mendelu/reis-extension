import { FileUp } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { currentSchool } from '../../../utils/school';

/**
 * "Pomozte reIS s vaší školou" in Profil (UIS spec §1, §5.1): only at a school
 * reIS derives from the shared UIS logic, where the student's own pages are
 * the only evidence. The sheet itself is SchoolPagesDialog, in AppOverlays.
 */
export function SchoolPagesRow({ onClose }: { onClose?: () => void }) {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.openSchoolPages);
  if (currentSchool.tier !== 'derived' || !currentSchool.has('reports')) return null;
  return (
    <button
      type="button"
      onClick={() => {
        onClose?.();
        void open();
      }}
      className="w-full flex items-start gap-3 px-1 py-1.5 hover:bg-base-200 rounded-lg transition-colors text-left"
    >
      <FileUp size={16} className="mt-0.5 shrink-0 text-base-content/50" />
      <span className="text-xs">
        <span className="block font-medium opacity-70">{t('sendPage.school.row')}</span>
        <span className="block text-base-content/70">{t('sendPage.school.rowHint')}</span>
      </span>
    </button>
  );
}
