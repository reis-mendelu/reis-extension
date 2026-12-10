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

/**
 * The registration funnel's counters (spec 2026-12-10): one outcome report per
 * finished send, and "late" only for a pick that was waiting when its window
 * opened and went out more than two minutes after.
 */
// 02:45 Prague on 9 Dec 2026 is 01:45 UTC.
const PEF_AT = Date.parse('2026-12-09T01:45:00Z');
const MIN = 60_000;
const pefWindow = (open: boolean): RegWindow => ({
  workplace: 'PEF',
  faculty: 'PEF',
  period: 'LS 2026/2027',
  start: '09.12.2026 02:45',
  end: '16.12.2026 23:59',
  open,
});
const pick = (code: string, waitingSince?: number): RegPick => ({
  subjectId: code,
  addValue: `${code}:5`,
  code,
  name: code,
  faculty: 'PEF',
  credits: 5,
  openAt: null,
  ...(waitingSince === undefined ? {} : { waitingSince }),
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
const answer = (arch: string[], messages: string[] = []): RegistrationPage => ({
  windows: [],
  arch: arch.map(row),
  messages,
  predaneObdobi: '829',
});

function harness(picks: RegPick[], add: RegistrationIo['add'], windowOpen: boolean) {
  let state: RegistrationState = {
    ...initialRegistrationState,
    page: { ...answer([]), windows: [pefWindow(windowOpen)] },
    picks,
    studium: '1',
  };
  const onSend = vi.fn();
  const onOutcome = vi.fn();
  const host: SenderHost = {
    state: () => state,
    io: () => ({ add }) as unknown as RegistrationIo,
    patch: (p) => (state = { ...state, ...p }),
    reload: vi.fn(async () => {}),
    persistPicks: () => {},
    onSend,
    onOutcome,
  };
  return { host, onSend, onOutcome, get: () => state };
}

const allIn = vi.fn(async (_c: unknown, values: string[]) =>
  answer(values.map((v) => v.split(':')[0]!))
);

describe('registration send counters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    allIn.mockClear();
  });
  afterEach(() => {
    resetRegistrationSender();
    vi.useRealTimers();
  });

  it('is not late when reIS is open at the opening', async () => {
    vi.setSystemTime(PEF_AT - 30_000);
    const h = harness([pick('EBC-WGD', PEF_AT - 60 * MIN)], allIn, false);
    armRegistrationSender(h.host);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(h.onSend).toHaveBeenCalledTimes(1);
    expect(h.onSend).toHaveBeenCalledWith({ late: false });
  });

  it('is late when the window opened ten minutes before reIS was opened', async () => {
    vi.setSystemTime(PEF_AT + 10 * MIN);
    const h = harness([pick('EBC-WGD', PEF_AT - 60 * MIN)], allIn, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onSend).toHaveBeenCalledWith({ late: true });
  });

  it('is not late for a pick added after its window opened ("odejde hned")', async () => {
    vi.setSystemTime(PEF_AT + 10 * MIN);
    const h = harness([pick('EBC-WGD', PEF_AT + 9 * MIN)], allIn, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onSend).toHaveBeenCalledWith({ late: false });
  });

  it('never calls a pick from before waitingSince existed late', async () => {
    vi.setSystemTime(PEF_AT + 10 * MIN);
    const h = harness([pick('EBC-WGD')], allIn, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onSend).toHaveBeenCalledWith({ late: false });
  });

  it('reports an added send once', async () => {
    vi.setSystemTime(PEF_AT + MIN);
    const h = harness([pick('EBC-WGD', PEF_AT - MIN)], allIn, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onOutcome).toHaveBeenCalledTimes(1);
    expect(h.onOutcome).toHaveBeenCalledWith(['registration_added']);
  });

  it('reports a refused subject beside an added one, and nothing about which', async () => {
    vi.setSystemTime(PEF_AT + MIN);
    const add = vi.fn(async () =>
      answer(['EBC-WGD'], ['EBC-ALG Algoritmizace: Kapacita je plná.'])
    );
    const h = harness([pick('EBC-WGD', 0), pick('EBC-ALG', 0)], add, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onOutcome).toHaveBeenCalledTimes(1);
    expect(h.onOutcome).toHaveBeenCalledWith(['registration_added', 'registration_refused']);
  });

  it('reports a send IS never answered as unsent, and its retry is not late', async () => {
    vi.setSystemTime(PEF_AT + MIN);
    const silent = vi.fn(async () => answer([]));
    const h = harness([pick('EBC-WGD', PEF_AT - MIN)], silent, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(h.onOutcome).toHaveBeenCalledTimes(1);
    expect(h.onOutcome).toHaveBeenCalledWith(['registration_unsent']);
    expect(h.get().send.phase).toBe('unsent');
    // Zkusit znovu ten minutes later: the wait restarted when IS left it unanswered.
    vi.setSystemTime(Date.now() + 10 * MIN);
    h.host.patch({ send: { ...h.get().send, phase: 'idle', unsent: [] } });
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onSend).toHaveBeenLastCalledWith({ late: false });
  });

  it('does not report unsent for an older pick still left over from an earlier send', async () => {
    vi.setSystemTime(PEF_AT + MIN);
    const h = harness([pick('LEZ', 0), pick('EBC-WGD', 0)], allIn, true);
    // LEZ was left unanswered by an earlier send; this send takes EBC-WGD only.
    h.host.patch({ send: { ...h.get().send, phase: 'unsent', unsent: ['LEZ'] } });
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.get().send.phase).toBe('unsent');
    expect(h.onOutcome).toHaveBeenCalledWith(['registration_added']);
  });

  it('is not late when it goes at the later time IS named for the pick', async () => {
    // Window 02:45; IS said "od 02:54" for this pick; reIS sends at 02:55.
    vi.setSystemTime(PEF_AT + 10 * MIN);
    const p = { ...pick('EBC-WGD', PEF_AT - 60 * MIN), openAt: '09.12.2026 02:54' };
    const h = harness([p], allIn, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onSend).toHaveBeenCalledWith({ late: false });
  });

  it('is late when it goes well after the later time IS named', async () => {
    // IS said "od 02:50"; reIS was closed and sends at 02:55.
    vi.setSystemTime(PEF_AT + 10 * MIN);
    const p = { ...pick('EBC-WGD', PEF_AT - 60 * MIN), openAt: '09.12.2026 02:50' };
    const h = harness([p], allIn, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onSend).toHaveBeenCalledWith({ late: true });
  });

  it('does not call a pick of an unknown faculty late', async () => {
    vi.setSystemTime(PEF_AT + 10 * MIN);
    const h = harness([{ ...pick('XYZ', PEF_AT - 60 * MIN), faculty: null }], allIn, true);
    armRegistrationSender(h.host);
    vi.setSystemTime(Date.now() + 3);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.onSend).toHaveBeenCalledWith({ late: false });
  });
});
