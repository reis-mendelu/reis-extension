import { Lock } from 'lucide-react';
import type { ExamSection } from '../../types/exams';
import { useTranslation } from '../../hooks/useTranslation';
import { isSectionBlocked } from '../../utils/exams/blockReasons';

/**
 * The extension's half of the phone card's header lock: nothing in this
 * section can be taken, said on the header before any term is opened. Each
 * term tile still says its own reason ("Nemáš zápočet").
 */
export function SectionLock({ section, now }: { section: ExamSection; now: Date }) {
  const { t } = useTranslation();
  if (!isSectionBlocked(section, now)) return null;
  return (
    <Lock
      size={14}
      role="img"
      aria-label={t('mobile.exams.cannotRegister')}
      data-testid="exam-locked"
      className="flex-shrink-0 text-[var(--tone-warning)]"
    />
  );
}
