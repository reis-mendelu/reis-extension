/** Where a one-time bubble sits relative to what it points at. */
export type HintSide = 'right' | 'left' | 'above' | 'below';

/** A box in the coordinates of the element the bubble hangs from. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface HintPlacement {
  left: number;
  top: number;
  side: HintSide;
  /** Above or below: the arrow's x in the bubble, under or over the anchor's middle. */
  arrowX: number;
}

/** Room for the arrow between the anchor and the bubble. */
export const HINT_GAP = 7;
/** Kept clear of the box's edges. */
const MARGIN = 8;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));

interface Option {
  placement: HintPlacement;
  fits: boolean;
  covered: number;
}

function optionsFor(
  box: { width: number; height: number },
  anchor: Box,
  size: { width: number; height: number },
  avoid: readonly Box[],
  sides: readonly HintSide[]
): Option[] {
  const midX = anchor.left + anchor.width / 2;
  const midY = anchor.top + anchor.height / 2;
  return sides.map((side) => {
    const beside = side === 'left' || side === 'right';
    const left = beside
      ? side === 'right'
        ? anchor.left + anchor.width + HINT_GAP
        : anchor.left - HINT_GAP - size.width
      : clamp(midX - size.width / 2, MARGIN, box.width - MARGIN - size.width);
    const top = beside
      ? midY - size.height / 2
      : side === 'below'
        ? anchor.top + anchor.height + HINT_GAP
        : anchor.top - HINT_GAP - size.height;
    const fits = beside
      ? left >= MARGIN && left + size.width <= box.width - MARGIN
      : top >= 0 && top + size.height <= box.height;
    const rect = { left, top, width: size.width, height: size.height };
    const covered = avoid.reduce((sum, b) => sum + overlap(rect, b), 0);
    const arrowX = clamp(midX - left, 10, size.width - 10);
    return { placement: { left, top, side, arrowX }, fits, covered };
  });
}

/**
 * Where a hint bubble goes (RE-009): at the first of `anchors`, on the first
 * of `sides`, that stays inside the box and covers nothing in `avoid`. Elijah's
 * reviews of #853 asked for both: a bubble under the day's emoji covered the
 * name of the 8:00 lesson, and one beside it covered Thursday's emoji, another
 * event. When every spot covers something, the one that covers least, in that
 * order; when none even fits, the first anchor's last side.
 *
 * More than one anchor is for the lesson bubble: any lesson of the week will
 * do, and the first one's surroundings may be full (a lesson right under it).
 *
 * Beside the anchor, the bubble is centred on its line; above or below, on its
 * middle, pushed in from the box's edges, the arrow still at the anchor.
 */
export function placeHint(
  box: { width: number; height: number },
  anchors: readonly Box[],
  size: { width: number; height: number },
  avoid: readonly Box[],
  sides: readonly HintSide[]
): HintPlacement | null {
  const first = anchors[0];
  if (!first) return null;
  const all = anchors.flatMap((a) => optionsFor(box, a, size, avoid, sides));
  const best = all
    .filter((o) => o.fits)
    .reduce<Option | undefined>(
      (min, o) => (min === undefined || o.covered < min.covered ? o : min),
      undefined
    );
  return (best ?? optionsFor(box, first, size, avoid, sides).at(-1)!).placement;
}
