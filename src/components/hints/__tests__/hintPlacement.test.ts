import { describe, it, expect } from 'vitest';
import { placeHint } from '../hintPlacement';

const box = { width: 390, height: 600 };
const size = { width: 145, height: 24 };
const pill = (left: number) => ({ left, top: 40, width: 47, height: 18 });

describe('placeHint', () => {
  it('sits to the right of the anchor, centred on its line', () => {
    expect(placeHint(box, [pill(110)], size, [], ['right', 'left'])).toMatchObject({
      side: 'right',
      left: 164,
      top: 37,
    });
  });

  it('goes to the left when the right has no room', () => {
    expect(placeHint(box, [pill(300)], size, [], ['right', 'left'])).toMatchObject({
      side: 'left',
      left: 148,
    });
  });

  // Elijah's review of #853 v2: at 320px the bubble right of Tuesday's pill
  // hid Thursday's, another day with events, and Monday is too narrow for it.
  it('never covers another day with events: above the pill when both sides would', () => {
    const tuesday = pill(96);
    const thursday = pill(190);
    const p = placeHint(
      { width: 320, height: 60 },
      [tuesday],
      size,
      [tuesday, thursday],
      ['right', 'left', 'above']
    );
    expect(p!.side).toBe('above');
    expect(p!.top).toBe(40 - 7 - 24);
    // Pushed in from the left edge; the arrow still points at the pill's middle.
    expect(p!.left).toBe(47);
    expect(p!.arrowX).toBe(96 + 23.5 - 47);
  });

  it('keeps to the right when nothing with events is there', () => {
    const tuesday = pill(96);
    const p = placeHint(
      { width: 390, height: 60 },
      [tuesday],
      size,
      [tuesday],
      ['right', 'left', 'above']
    );
    expect(p!.side).toBe('right');
  });

  it('a lesson: below it, never over its own name', () => {
    const lesson = { left: 60, top: 0, width: 42, height: 80 };
    const p = placeHint(box, [lesson], { width: 190, height: 36 }, [lesson], ['below', 'above']);
    expect(p).toMatchObject({ side: 'below', top: 87, left: 8 });
  });

  it('a lesson with another under it: the side that covers least', () => {
    const lesson = { left: 60, top: 200, width: 42, height: 80 };
    const next = { left: 60, top: 290, width: 42, height: 80 };
    const p = placeHint(
      box,
      [lesson],
      { width: 190, height: 36 },
      [lesson, next],
      ['below', 'above']
    );
    expect(p!.side).toBe('above');
    expect(p!.top).toBe(200 - 7 - 36);
  });

  it('several lessons: the first one with room around it', () => {
    // Algoritmizace at the top of the grid with Statistika right under it, so
    // under it covers Statistika's name and there is no room above; Mikro-
    // ekonomie later has free space under it.
    const algo = { left: 138, top: 0, width: 42, height: 60 };
    const stat = { left: 138, top: 84, width: 42, height: 60 };
    const mikro = { left: 92, top: 210, width: 42, height: 60 };
    const p = placeHint(
      box,
      [algo, mikro],
      { width: 190, height: 36 },
      [algo, stat, mikro],
      ['below', 'above']
    );
    expect(p).toMatchObject({ side: 'below', top: 210 + 60 + 7 });
  });

  it('nothing to point at: no placement', () => {
    expect(placeHint(box, [], size, [], ['right'])).toBeNull();
  });
});
