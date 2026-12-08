import { useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';

interface Placement {
  left: number;
  top: number;
  arrow: number;
}

/**
 * RE-009's one-time hint: "Klepni a uvidíš akci" in a small bubble under the
 * first day of the week that has events, on both trees. It is one control:
 * a tap anywhere on it closes it for good, which is what its ✕ says.
 *
 * It hangs from its positioned parent (the day strip's row, the week header)
 * and points at the element in it marked `data-event-hint-anchor` for the
 * day, the day's emoji pill (DayEventsPill).
 * Measured before paint and again when the box changes size, and kept 8px
 * inside the box at both ends, so on the first or last day of a 320pt week it
 * slides inwards and only its arrow stays over the day.
 */
export function EventTapHint({
  anchorIso,
  pointer,
  onDismiss,
}: {
  anchorIso: string;
  /** A tap on the phone, a click in the extension. */
  pointer: 'tap' | 'click';
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLButtonElement>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const label = t(
    pointer === 'tap' ? 'mobile.calendar.eventTapHint' : 'mobile.calendar.eventTapHintClick'
  );

  useLayoutEffect(() => {
    // The box it hangs from is its own positioned parent, read off the bubble:
    // a parent's ref is attached after a child's layout effect has run.
    const bubble = ref.current;
    const box = (bubble?.offsetParent ?? bubble?.parentElement) as HTMLElement | null;
    if (!box || !bubble) return;
    const place = () => {
      const anchor = box.querySelector<HTMLElement>(`[data-event-hint-anchor="${anchorIso}"]`);
      if (!anchor) return setPlacement(null);
      const b = box.getBoundingClientRect();
      const a = anchor.getBoundingClientRect();
      const width = bubble.offsetWidth;
      const center = a.left + a.width / 2 - b.left;
      const left = Math.max(8, Math.min(center - width / 2, b.width - width - 8));
      setPlacement({ left, top: a.bottom - b.top + 6, arrow: center - left });
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [anchorIso]);

  return (
    <button
      ref={ref}
      type="button"
      data-testid="event-tap-hint"
      onClick={(e) => {
        // Not a tap on the day under it.
        e.stopPropagation();
        onDismiss();
      }}
      aria-label={`${label}. ${t('common.close')}`}
      // Unseen until placed, so it never paints at the box's corner first.
      style={
        placement
          ? { left: placement.left, top: placement.top }
          : { left: 0, top: 0, visibility: 'hidden' }
      }
      className="absolute z-30 flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-neutral py-1.5 pl-2.5 pr-1.5 text-xs font-semibold text-neutral-content shadow-popup"
    >
      {placement && (
        <span
          aria-hidden
          className="absolute -top-1 h-2 w-2 rotate-45 bg-neutral"
          style={{ left: placement.arrow - 4 }}
        />
      )}
      {label}
      <X aria-hidden className="h-3.5 w-3.5 opacity-70" />
    </button>
  );
}
