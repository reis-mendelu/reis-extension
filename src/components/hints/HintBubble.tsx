import { useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { placeHint, type Box, type HintPlacement, type HintSide } from './hintPlacement';

const ARROW: Record<HintSide, string> = {
  right: '-left-1 top-1/2 -translate-y-1/2',
  left: '-right-1 top-1/2 -translate-y-1/2',
  above: '-bottom-1 -translate-x-1/2',
  below: '-top-1 -translate-x-1/2',
};

/**
 * A one-time hint bubble (RE-009) on both trees: the event day's, the
 * lesson's. It is one control: a tap anywhere on it closes it for good, which
 * is what its ✕ says.
 *
 * It hangs from its positioned parent and points at an element in it that one
 * of `anchors` selects. Where it goes is `placeHint`'s: the first anchor and
 * side that fits and covers nothing `avoid` selects. Measured before paint and again
 * when the box changes size.
 */
export function HintBubble({
  anchors,
  avoid,
  sides,
  label,
  testId,
  wrap = false,
  onDismiss,
}: {
  /** Selectors of what it may point at, the first preferred (placeHint). */
  anchors: readonly string[];
  avoid: string;
  sides: readonly HintSide[];
  label: string;
  testId: string;
  /** A long text wraps onto two lines instead of running across the week. */
  wrap?: boolean;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLButtonElement>(null);
  const [placement, setPlacement] = useState<HintPlacement | null>(null);

  useLayoutEffect(() => {
    // The box is the bubble's own positioned parent, read off the bubble: a
    // parent's ref is attached after a child's layout effect has run.
    const bubble = ref.current;
    const box = (bubble?.offsetParent ?? bubble?.parentElement) as HTMLElement | null;
    if (!box || !bubble) return;
    const place = () => {
      const b = box.getBoundingClientRect();
      const local = (el: Element): Box => {
        const r = el.getBoundingClientRect();
        return { left: r.left - b.left, top: r.top - b.top, width: r.width, height: r.height };
      };
      const others = Array.from(box.querySelectorAll(avoid), local);
      const size = { width: bubble.offsetWidth, height: bubble.offsetHeight };
      const targets = anchors.flatMap((sel) => {
        const el = box.querySelector(sel);
        return el ? [local(el)] : [];
      });
      setPlacement(placeHint(b, targets, size, others, sides));
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
    // `sides` is a constant at each call site; `anchors` is compared by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchors.join('|'), avoid]);

  return (
    <button
      ref={ref}
      type="button"
      data-testid={testId}
      data-side={placement?.side}
      onClick={(e) => {
        // Not a tap on what is under it.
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
      className={`absolute z-30 flex items-center gap-1.5 rounded-lg bg-neutral py-1 pl-2 pr-1.5 text-left text-xs font-semibold text-neutral-content shadow-popup ${
        wrap ? 'w-max max-w-[12.5rem] leading-4' : 'whitespace-nowrap'
      }`}
    >
      {placement && (
        <span
          aria-hidden
          style={
            placement.side === 'above' || placement.side === 'below'
              ? { left: placement.arrowX }
              : undefined
          }
          className={`absolute h-2 w-2 rotate-45 bg-neutral ${ARROW[placement.side]}`}
        />
      )}
      <span>{label}</span>
      <X aria-hidden className="h-3.5 w-3.5 flex-shrink-0 opacity-70" />
    </button>
  );
}
