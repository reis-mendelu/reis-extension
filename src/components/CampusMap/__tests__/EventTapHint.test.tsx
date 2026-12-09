import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EventTapHint } from '../EventTapHint';

/**
 * Where RE-009's bubble sits. Under the pill it covered the name of the 8:00
 * lesson on every width (Elijah's review of #853); it sits beside the pill,
 * on its line, to the right or, without room there, to the left.
 */
const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
  }) as DOMRect;

function renderHint() {
  render(
    <div data-testid="box">
      <span data-testid="pill" data-event-hint-anchor="2026-12-08" />
      <EventTapHint anchorIso="2026-12-08" pointer="tap" onDismiss={() => {}} />
    </div>
  );
}

afterEach(() => vi.restoreAllMocks());

function mockGeometry(pillLeft: number, boxWidth: number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement
  ) {
    if (this.dataset.testid === 'pill') return rect(pillLeft, 140, 47, 18);
    return rect(0, 100, boxWidth, 80);
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(145);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(24);
}

describe('EventTapHint placement', () => {
  it('sits to the right of the pill, centred on its line, not under it', () => {
    mockGeometry(110, 390);
    renderHint();
    const hint = screen.getByTestId('event-tap-hint');
    // pill right 157 + 7; pill centre 49 in the box, minus half of 24.
    expect(hint.style.left).toBe('164px');
    expect(hint.style.top).toBe('37px');
    expect(hint.style.visibility).toBe('');
    expect(hint.querySelector('span[aria-hidden]')!.className).toContain('-left-1');
  });

  it('goes to the left of the pill when the right has no room', () => {
    mockGeometry(300, 390);
    renderHint();
    const hint = screen.getByTestId('event-tap-hint');
    // pill left 300 - 7 - 145.
    expect(hint.style.left).toBe('148px');
    expect(hint.querySelector('span[aria-hidden]')!.className).toContain('-right-1');
  });
});
