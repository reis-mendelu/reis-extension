import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { useRef } from 'react';
import { useChipLabelForm, type ChipLabelForm } from '../useChipLabelForm';

// Greptile on #851: the fit rule was tested, the hook reading the page was not.
// jsdom lays nothing out, so each chip and copy says its width in a data-w.
type Widths = Record<ChipLabelForm, number>;

let observers: { cb: ResizeObserverCallback; observed: Element[]; disconnected: boolean }[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      entry: (typeof observers)[number];
      constructor(cb: ResizeObserverCallback) {
        this.entry = { cb, observed: [], disconnected: false };
        observers.push(this.entry);
      }
      observe(el: Element) {
        this.entry.observed.push(el);
      }
      disconnect() {
        this.entry.disconnected = true;
      }
      unobserve() {}
    }
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement
  ) {
    return Number(this.dataset.w ?? 0);
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement
  ) {
    return { width: Number(this.dataset.w ?? 0) } as DOMRect;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Strip({ chip, lines, days }: { chip: number; lines: Widths; days: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const form = useChipLabelForm(ref, true, days);
  return (
    <>
      <output data-testid="form">{form}</output>
      <div ref={ref}>
        {days.split(',').map((d) => (
          <span key={d} data-w={chip}>
            {(Object.keys(lines) as ChipLabelForm[]).map((f) => (
              <span key={f} data-measure={f} data-w={lines[f]} />
            ))}
          </span>
        ))}
      </div>
    </>
  );
}

// Measured at 390pt: "Mon 21" 51.5, "Mo 21" 43.1, smaller 37.
const lines390: Widths = { full: 51.5, short: 43.1, small: 37 };

describe('useChipLabelForm on the page', () => {
  it('measures before the first paint, from the chips and their copies', () => {
    render(<Strip chip={38} lines={lines390} days="a,b,c" />);
    expect(screen.getByTestId('form').textContent).toBe('small');
    // Every chip and every unseen copy is watched.
    expect(observers[0]!.observed).toHaveLength(3 + 3 * 3);
  });

  it('measures again when a width changes', () => {
    const { container } = render(<Strip chip={38} lines={lines390} days="a,b" />);
    container.querySelectorAll<HTMLElement>('[data-w="38"]').forEach((c) => (c.dataset.w = '57'));
    act(() => observers[0]!.cb([], {} as ResizeObserver));
    expect(screen.getByTestId('form').textContent).toBe('full');
  });

  it('keeps its form while the chips have no width yet', () => {
    render(<Strip chip={0} lines={lines390} days="a,b" />);
    expect(screen.getByTestId('form').textContent).toBe('full');
  });

  it('watches the new chips of another week and lets the old observer go', () => {
    const { rerender } = render(<Strip chip={38} lines={lines390} days="a,b" />);
    rerender(<Strip chip={57} lines={lines390} days="c,d,e" />);
    expect(observers[0]!.disconnected).toBe(true);
    expect(observers[1]!.observed).toHaveLength(3 + 3 * 3);
    expect(screen.getByTestId('form').textContent).toBe('full');
  });

  it('lets go of the observer when the strip goes', () => {
    const { unmount } = render(<Strip chip={38} lines={lines390} days="a" />);
    unmount();
    expect(observers[0]!.disconnected).toBe(true);
  });
});
