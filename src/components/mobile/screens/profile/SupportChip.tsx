import { Heart } from 'lucide-react';
import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { formatBadgeDate, isBadgeValid } from '../../../../utils/supportBadge';

const CHIP =
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5';

/**
 * Podpořit reIS's one entry (Dominik, 2026-12-02): a chip under the student's
 * name, on the ID line, so Profil gets no new row (its 375×667 budget,
 * storeRatingByTree.test.ts). "♡ Podpořit" without a badge; "Podporovatel do
 * 1. 1." with one. Either opens the sheet: a supporter can add 30 days.
 *
 * The store is the switch: no products, no "Podpořit" chip. A valid badge
 * still shows when the products did not load (offline), but cannot be tapped.
 * Phone and iPad only (guard: supportIsPhoneOnly.test.ts).
 */
export function SupportChip() {
  const { t, language } = useTranslation();
  const products = useAppStore((s) => s.supportProducts);
  const until = useAppStore((s) => s.supporterUntil);
  const pushSheet = useAppStore((s) => s.pushSheet);
  // The app's clock, not Date.now(): a badge that ends while Profil stays
  // open goes with the next tick instead of waiting for a re-render.
  const now = useAppStore((s) => s.now);
  const supporter = isBadgeValid(until, now.getTime());
  if (!products.length && !supporter) return null;

  const label = supporter
    ? t('mobile.support.chipSupporter', { date: formatBadgeDate(until!, language) })
    : t('mobile.support.chip');
  const look = supporter
    ? `${CHIP} bg-error/10 text-[var(--tone-error)]`
    : `${CHIP} border border-base-content/15 text-base-content/80`;
  const body = (
    <>
      <Heart
        size={12}
        strokeWidth={2.5}
        aria-hidden
        className={supporter ? 'fill-current' : 'text-[var(--tone-error)]'}
      />
      {label}
    </>
  );

  if (!products.length) {
    return (
      <span data-testid="support-chip" className={look}>
        {body}
      </span>
    );
  }
  return (
    <button
      type="button"
      data-testid="support-chip"
      onClick={() => pushSheet({ kind: 'support' })}
      // A taller hit area than the chip draws, so a thumb finds it without the
      // chip itself making the identity block taller. It grows down into the
      // block's padding, not up: the name above keeps its long-press.
      className={`${look} relative after:absolute after:-inset-x-1 after:-top-1 after:-bottom-3`}
    >
      {body}
    </button>
  );
}

/** The small heart on the avatar while the badge is valid. */
export function SupporterHeart() {
  const { t } = useTranslation();
  const until = useAppStore((s) => s.supporterUntil);
  const now = useAppStore((s) => s.now);
  if (!isBadgeValid(until, now.getTime())) return null;
  return (
    <span
      data-testid="supporter-heart"
      role="img"
      aria-label={t('mobile.support.badgeLabel')}
      className="pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-base-100"
    >
      <Heart
        size={11}
        strokeWidth={2.5}
        aria-hidden
        className="fill-current text-[var(--tone-error)]"
      />
    </span>
  );
}
