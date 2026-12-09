import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  armRegistrationSender,
  resetRegistrationSender,
  type SenderHost,
} from '../registrationSender';
import {
  initialRegistrationState,
  type RegPick,
  type RegistrationIo,
  type RegistrationState,
} from '../../../store/slices/registration/registrationTypes';
import type { ArchRow, RegWindow, RegistrationPage } from '../../../api/registration/types';

vi.mock('../../../utils/reportError', () => ({ logError: vi.fn() }));

// 02:45 Prague on 9 Dec 2026 is 01:45 UTC.
const PEF_AT = Date.parse('2026-12-09T01:45:00Z');
const window = (faculty: string, start: string, open = false): RegWindow => ({
  workplace: faculty,
  faculty,
  period: 'LS 2026/2027',
  start,
  end: '16.12.2026 23:59',
  open,
});
const WINDOWS = [window('CSA', '07.12.2026 00:00', true), window('PEF', '09.12.2026 02:45')];
const pick = (code: string, faculty: string): RegPick => ({
  subjectId: code,
  addValue: `${code}:5`,
  code,
  name: code,
  faculty,
  credits: 5,
  openAt: null,
});
const row = (code: string): ArchRow => ({
  code,
  name: code,
  subjectId: code,
  faculty: 'PEF',
  required: false,
  credits: 5,
  insertedAt: '',
  limit: null,
  rank: 1,
  rowId: code,
  met: true,
  reasons: [],
  exemption: null,
});
const page = (arch: string[], windows: RegWindow[] = WINDOWS): RegistrationPage => ({
  windows,
  arch: arch.map(row),
  messages: [],
  predaneObdobi: '829',
});

function harness(picks: RegPick[], add: RegistrationIo['add'], reload = async () => {}) {
  let state: RegistrationState = {
    ...initialRegistrationState,
    page: page([]),
    picks,
    studium: '1',
  };
  const io = { add } as unknown as RegistrationIo;
  const host: SenderHost = {
    state: () => state,
    io: () => io,
    patch: (p) => (state = { ...state, ...p }),
    reload: vi.fn(reload),
    persistPicks: () => {},
  };
  return {
    host,
    get: () => state,
    set: (p: Partial<RegistrationState>) => (state = { ...state, ...p }),
  };
}

describe('registrationSender', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(PEF_AT - 10 * 60_000));
  });
  afterEach(() => {
    resetRegistrationSender();
    vi.useRealTimers();
  });

  it('fires at the opening even when the pre-read never answers', async () => {
    const add = vi.fn(async (_c: unknown, values: string[]) =>
      page(values.map((v) => v.split(':')[0]!))
    );
    const h = harness([pick('EBC-WGD', 'PEF')], add, () => new Promise(() => {}));
    armRegistrationSender(h.host);
    await vi.advanceTimersByTimeAsync(10 * 60_000 + 100);
    expect(h.host.reload).toHaveBeenCalled();
    expect(add).toHaveBeenCalledTimes(1);
    expect(h.get().picks).toEqual([]);
  });

  it('a pick left unsent does not stop a later faculty from firing', async () => {
    const add = vi.fn(async (_c: unknown, values: string[]) =>
      page(values.filter((v) => v.startsWith('EBC')).map((v) => v.split(':')[0]!))
    );
    // LEZ (CSA, open now) never gets in; EBC-WGD (PEF) opens in 10 minutes.
    const h = harness([pick('LEZ', 'CSA'), pick('EBC-WGD', 'PEF')], add);
    armRegistrationSender(h.host);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(h.get().send.phase).toBe('unsent');
    expect(h.get().send.unsent).toEqual(['LEZ']);
    expect(add.mock.calls[0]?.[1]).toEqual(['LEZ:5']);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    const sent = add.mock.calls.map((c) => c[1]);
    expect(sent.at(-1)).toEqual(['EBC-WGD:5']);
    expect(h.get().picks.map((p) => p.code)).toEqual(['LEZ']);
  });

  it('sends a pick whose faculty is already open, at once', async () => {
    const add = vi.fn(async (_c: unknown, values: string[]) =>
      page(values.map((v) => v.split(':')[0]!))
    );
    const h = harness([pick('LEZ', 'CSA')], add);
    armRegistrationSender(h.host);
    // On a phone the timer never runs in the same millisecond it was set.
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(add).toHaveBeenCalledTimes(1);
    expect(h.get().picks).toEqual([]);
    expect(h.get().added).toEqual(['LEZ']);
  });

  it('keeps the windows it had: the add answer carries none', async () => {
    const add = vi.fn(async () => page(['EBC-WGD'], []));
    const h = harness([pick('EBC-WGD', 'PEF')], add);
    armRegistrationSender(h.host);
    await vi.advanceTimersByTimeAsync(10 * 60_000 + 1_000);
    expect(h.get().page?.arch?.map((a) => a.code)).toEqual(['EBC-WGD']);
    expect(h.get().page?.windows).toEqual(WINDOWS);
  });

  it('does not send a pick removed in the last minute, and is not "sending" before the opening', async () => {
    const add = vi.fn(async (_c: unknown, values: string[]) =>
      page(values.map((v) => v.split(':')[0]!))
    );
    const h = harness([pick('EBC-WGD', 'PEF'), pick('EBC-ALG', 'PEF')], add);
    armRegistrationSender(h.host);
    await vi.advanceTimersByTimeAsync(9 * 60_000 + 30_000);
    expect(h.get().send.phase).toBe('idle');
    h.set({ picks: h.get().picks.filter((p) => p.code !== 'EBC-ALG') });
    await vi.advanceTimersByTimeAsync(31_000);
    expect(add.mock.calls.map((c) => c[1])).toEqual([['EBC-WGD:5']]);
  });

  it('checks the session twice: as the last 15 minutes begin and a minute before', async () => {
    vi.setSystemTime(new Date(PEF_AT - 20 * 60_000));
    const add = vi.fn(async (_c: unknown, values: string[]) =>
      page(values.map((v) => v.split(':')[0]!))
    );
    const h = harness([pick('EBC-WGD', 'PEF')], add);
    armRegistrationSender(h.host);
    await vi.advanceTimersByTimeAsync(5 * 60_000 - 1_000);
    expect(h.host.reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.host.reload).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(14 * 60_000);
    expect(h.host.reload).toHaveBeenCalledTimes(2);
    expect(add).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(62_000);
    expect(add).toHaveBeenCalledTimes(1);
  });

  it('sends a companion right after its lead got in, in its own POST', async () => {
    const add = vi.fn(async (_c: unknown, values: string[]) =>
      page(values.map((v) => v.split(':')[0]!))
    );
    const kred = { ...pick('KRED', 'CSA'), after: 'TVS-VOL' };
    const h = harness([pick('TVS-VOL', 'CSA'), kred], add);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(add.mock.calls.map((c) => c[1])).toEqual([['TVS-VOL:5'], ['KRED:5']]);
    expect(h.get().picks).toEqual([]);
  });

  it('never sends a companion whose lead is neither waiting nor registered', async () => {
    const add = vi.fn(async (_c: unknown, values: string[]) =>
      page(values.map((v) => v.split(':')[0]!))
    );
    const h = harness([{ ...pick('KRED', 'CSA'), after: 'TVS-VOL' }], add);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(add).not.toHaveBeenCalled();
  });
});
