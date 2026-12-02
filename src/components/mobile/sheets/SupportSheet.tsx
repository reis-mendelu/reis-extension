import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useAppStore } from '../../../store/useAppStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useScreenSignal } from '../../../hooks/useScreenSignal';
import { buySupport, restoreSupport } from '../../../mobile/support';
import { formatBadgeDate, PRESELECTED_PRODUCT_ID } from '../../../utils/supportBadge';
import { priceLabel } from './supportPrice';

/**
 * Podpořit reIS (spec docs/superpowers/specs/2026-12-01-podporit-reis-design.md):
 * three amounts with 99 Kč selected, one button, the store's own confirm.
 * Chip → "Podpořit za 99 Kč" → the store: three taps. Under the button one
 * line and nothing else (Dominik cut the rest, 2026-12-02); the seller's name
 * is on the store's own sheet. "Obnovit nákupy" on iOS only, where the store
 * keeps a history to restore from.
 *
 * Works in demo mode: App Review buys a sandbox product from here.
 */
export function SupportSheet({ onClose }: { onClose: () => void }) {
  const { t, language } = useTranslation();
  const products = useAppStore((s) => s.supportProducts);
  const restorable = useAppStore((s) => s.supportRestorable);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useScreenSignal('screen_support');

  const selected =
    products.find((p) => p.id === picked) ??
    products.find((p) => p.id === PRESELECTED_PRODUCT_ID) ??
    products[Math.floor(products.length / 2)];

  // A late answer closes THIS sheet only: Android Back may have closed it while
  // the store sheet was up, and a support sheet opened since is a new one, not
  // ours to close. Mounted is the instance check; on top is the stack check.
  const mounted = useRef(true);
  useEffect(() => {
    // Set again on setup: StrictMode runs setup, cleanup, setup in dev.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const closeIfTop = () => {
    if (!mounted.current) return;
    const st = useAppStore.getState();
    if (st.mobileSheets.at(-1)?.kind === 'support') st.popSheet();
  };

  const buy = async () => {
    if (!selected || busy) return;
    setBusy(true);
    const r = await buySupport(selected.id);
    setBusy(false);
    if (r.kind === 'bought') {
      toast.success(t('mobile.support.thanks', { date: formatBadgeDate(r.end, language) }));
      closeIfTop();
    } else if (r.kind === 'deferred') {
      toast(t('mobile.support.deferred'));
      closeIfTop();
    } else if (r.kind === 'pending') toast(t('mobile.support.pending'));
    else if (r.kind === 'failed') toast.error(t('mobile.support.failed'));
  };

  const restore = async () => {
    if (busy) return;
    setBusy(true);
    const r = await restoreSupport();
    setBusy(false);
    if (r.kind === 'restored')
      toast.success(t('mobile.support.restored', { date: formatBadgeDate(r.end, language) }));
    else if (r.kind === 'none') toast(t('mobile.support.nothingToRestore'));
    else toast.error(t('mobile.support.restoreFailed'));
  };

  const close = busy ? () => undefined : onClose;
  return (
    <Sheet size="content" onClose={close}>
      <SheetHeader title={t('mobile.support.title')} onClose={close} />
      <div data-testid="support-sheet" className="flex flex-col gap-4 px-4 pb-5">
        <p className="text-sm text-base-content/70">{t('mobile.support.lead')}</p>
        {/* Toggle buttons, not radios: each is its own Tab stop and a tap or
            Enter picks it, which is what they do (no arrow-key roving). */}
        <div role="group" aria-label={t('mobile.support.amounts')} className="flex gap-2">
          {products.map((p) => {
            const on = p.id === selected?.id;
            return (
              <button
                key={p.id}
                type="button"
                data-testid="support-amount"
                aria-pressed={on}
                disabled={busy}
                onClick={() => setPicked(p.id)}
                className={`min-h-11 flex-1 rounded-xl border-2 text-base font-semibold tabular-nums ${
                  on
                    ? 'border-primary bg-primary/10 text-[var(--tone-primary)]'
                    : 'border-base-content/15 text-base-content/80'
                }`}
              >
                {priceLabel(p, language)}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-testid="support-buy"
            onClick={() => void buy()}
            disabled={busy || !selected}
            className="btn btn-primary min-h-12 w-full rounded-xl text-base"
          >
            {busy
              ? t('mobile.support.buying')
              : t('mobile.support.buy', { price: selected ? priceLabel(selected, language) : '' })}
          </button>
          <p className="text-center text-xs text-base-content/60">{t('mobile.support.note')}</p>
        </div>
        {restorable && (
          <button
            type="button"
            onClick={() => void restore()}
            disabled={busy}
            className="mx-auto min-h-11 px-3 text-sm font-medium text-base-content/70 underline underline-offset-2"
          >
            {t('mobile.support.restore')}
          </button>
        )}
      </div>
    </Sheet>
  );
}
