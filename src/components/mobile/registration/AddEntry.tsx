import { Plus, Search } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';

/**
 * "Přidat jiný předmět" on every Výběr screen (rule 2): opens Navíc, the
 * search for any subject, so the layout never stands between the student and
 * a pick. `label` for the screens after sending ("· odejde hned").
 */
export function AddEntry({ label }: { label?: string }) {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.openRegistrationAdd);
  return (
    <button
      type="button"
      data-testid="registration-add-entry"
      onClick={() => open()}
      className="flex min-h-12 w-full flex-shrink-0 items-center gap-3 rounded-2xl border border-base-content/15 bg-base-200 px-4 text-left"
    >
      <Search size={18} className="flex-shrink-0 text-base-content/70" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-base text-base-content/80">
        {label ?? t('registration.addOther')}
      </span>
      <Plus size={20} className="flex-shrink-0 text-base-content/80" aria-hidden />
    </button>
  );
}
