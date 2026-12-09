import { describe, expect, it } from 'vitest';
import { shouldHoldScreen } from '../screenHold';

const MIN = 60_000;
const now = 1_000_000_000;

describe('shouldHoldScreen', () => {
  it('starts 15 minutes before the opening, not earlier', () => {
    expect(shouldHoldScreen(false, { sending: false, nextPickAt: now + 16 * MIN, now })).toBe(
      false
    );
    expect(shouldHoldScreen(false, { sending: false, nextPickAt: now + 15 * MIN, now })).toBe(true);
  });

  it('holds while sending', () => {
    expect(shouldHoldScreen(false, { sending: true, nextPickAt: null, now })).toBe(true);
  });

  it('stays on after the first send while a later faculty still waits', () => {
    // PEF sent at 02:45; a CSA pick opens at 08:00.
    expect(shouldHoldScreen(true, { sending: false, nextPickAt: now + 5 * 60 * MIN, now })).toBe(
      true
    );
  });

  it('lets go once every waiting pick has been sent', () => {
    expect(shouldHoldScreen(true, { sending: false, nextPickAt: null, now })).toBe(false);
  });
});
