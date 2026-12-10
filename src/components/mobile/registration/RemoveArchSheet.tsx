import { useState } from 'react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { ArchRow } from '../../../api/registration/types';

/** Removing a registered subject asks first: the place in the queue is lost (decision 8, mockup 4a). */
export function RemoveArchSheet({ row, onClose }: { row: ArchRow; onClose: () => void }) {
  const { t } = useTranslation();
  const remove = useAppStore((s) => s.removeFromRegistrationArch);
  const busy = useAppStore((s) => s.registration.removing === row.rowId);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    if (!row.rowId) return;
    const ok = await remove(row.rowId);
    if (ok) onClose();
    else setFailed(true);
  };

  return (
    <Sheet size="content" onClose={onClose} elevated>
      <SheetHeader title={t('registration.removeTitle', { name: row.name })} onClose={onClose} />
      <div data-testid="registration-remove-confirm" className="flex flex-col gap-3 px-4 pb-5">
        <p className="text-sm text-base-content/80">{t('registration.removeBody')}</p>
        {!row.rowId && (
          <p className="text-sm font-medium text-base-content">{t('registration.cannotRemove')}</p>
        )}
        {failed && (
          <p className="text-sm font-medium text-base-content">{t('registration.removeFailed')}</p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 flex-1 rounded-xl border border-base-300 text-base font-semibold text-base-content/80"
          >
            {t('registration.keep')}
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={busy || !row.rowId}
            className="min-h-11 flex-1 rounded-xl bg-error text-base font-semibold text-error-content"
          >
            {t('registration.remove')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
