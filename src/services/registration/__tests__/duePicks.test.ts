import { describe, expect, it, vi } from 'vitest';
import { dueNowCount } from '../duePicks';
import {
  initialRegistrationState,
  type RegPick,
} from '../../../store/slices/registration/registrationTypes';

const OPEN = {
  workplace: 'CSA',
  faculty: 'CSA',
  period: 'LS',
  start: '01.12.2026 00:00',
  end: '31.12.2099 23:59',
  open: true,
};
const pick = (code: string, after?: string): RegPick => ({
  subjectId: code,
  addValue: `${code}:1`,
  code,
  name: code,
  faculty: 'CSA',
  credits: 1,
  openAt: null,
  ...(after ? { after } : {}),
});
const state = (picks: RegPick[], arch: string[] = []) => ({
  ...initialRegistrationState,
  picks,
  page: {
    windows: [OPEN],
    arch: arch.map((code) => ({ code }) as never),
    messages: [],
    predaneObdobi: '',
  },
});

describe('dueNowCount', () => {
  it('counts a pick whose window is open', () => {
    expect(dueNowCount(state([pick('VOL')]))).toBe(1);
  });

  it('counts it even when the clock ticks between reads (CI flake on #886)', () => {
    let t = Date.UTC(2026, 11, 10, 12);
    const spy = vi.spyOn(Date, 'now').mockImplementation(() => t++);
    try {
      expect(dueNowCount(state([pick('VOL')]))).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('a companion whose lead is neither waiting nor in IS is not due (review #872)', () => {
    expect(dueNowCount(state([pick('KRED', 'VOL')]))).toBe(0);
  });

  it('a companion goes with its waiting lead, or alone once the lead is in IS', () => {
    expect(dueNowCount(state([pick('VOL'), pick('KRED', 'VOL')]))).toBe(2);
    expect(dueNowCount(state([pick('KRED', 'VOL')], ['VOL']))).toBe(1);
  });
});
