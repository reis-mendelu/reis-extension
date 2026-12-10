import { Plus } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';

/**
 * "Přidat jiný předmět" on every Výběr screen (rule 2): opens Přidat, the one
 * place with a search field (bug 6), so the layout never stands between the
 * student and a pick. A button, not a field look-alike: there is one search.
 * `label` for the screens after sending ("· odejde hned").
 */
export function AddEntry({ label }: { label?: string }) {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.openRegistrationAdd);
  return (
    <button
      type="button"
      data-testid="registration-add-entry"
      onClick={() => open()}
      className="btn btn-outline min-h-12 w-full flex-shrink-0 justify-start gap-3 px-4 text-base font-semibold"
    >
      <Plus size={20} className="flex-shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-left">
        {label ?? t('registration.addOther')}
      </span>
    </button>
  );
}
