import { describe, expect, it } from 'vitest';
import { isTime } from '../opensAt';

describe('isTime', () => {
  it('reads IS times as Prague wall time, in winter (CET)', () => {
    expect(isTime('09.12.2026 02:45')).toBe(Date.parse('2026-12-09T01:45:00Z'));
  });

  it('and in summer (CEST)', () => {
    expect(isTime('01.07.2026 10:00')).toBe(Date.parse('2026-07-01T08:00:00Z'));
  });

  it('takes the time out of a longer IS sentence and rejects nonsense', () => {
    expect(isTime('od 9. 12. 2026 02:45.')).toBe(Date.parse('2026-12-09T01:45:00Z'));
    expect(isTime('zítra')).toBeNull();
  });
});
