import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../utils/reportError', () => ({ logError: vi.fn() }));
vi.mock('../../../api/examBlockReason', () => ({ fetchBlockReasons: vi.fn() }));
const stored = vi.hoisted(() => ({ map: {} as Record<string, unknown> }));
vi.mock('../blockReasonStore', () => ({
  loadStoredReasons: async () => stored.map,
  saveStoredReasons: async (m: Record<string, unknown>) => {
    stored.map = m;
  },
}));

import { enrichExamsWithBlockReasons, BLOCK_REASON_TTL_MS } from '../examBlockReasons';
import { fetchBlockReasons } from '../../../api/examBlockReason';
import type { ExamSubject, ExamTerm } from '../../../types/exams';

const fetchMock = vi.mocked(fetchBlockReasons);
const NOW = new Date(2026, 11, 10, 12, 0).getTime();
const NO_CREDIT = 'Nemáte udělen úspěšný zápočet, proto se na termín nemůžete přihlásit.';
const url = (id: string) =>
  `https://is.mendelu.cz/auth/student/terminy_seznam.pl?termin=${id};zobraz_duvod=1;lang=cz`;

const blocked = (id: string, over: Partial<ExamTerm> = {}): ExamTerm => ({
  id,
  date: '07.01.2027',
  time: '18:00',
  canRegisterNow: false,
  blockReasonUrl: url(id),
  ...over,
});

const exams = (...terms: ExamTerm[]): ExamSubject[] => [
  {
    version: 1,
    id: 'EBC-PS',
    name: 'Počítačové sítě',
    code: 'EBC-PS',
    sections: [{ id: 'EBC-PS-zk', name: 'Zkouška', type: 'exam', status: 'open', terms }],
  },
];

const termsOf = (data: ExamSubject[]) => data[0]!.sections[0]!.terms;

describe('enrichExamsWithBlockReasons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stored.map = {};
    fetchMock.mockResolvedValue([NO_CREDIT]);
  });

  it("reads IS's reason for a term with a reason link and no sign-up, and keeps when", async () => {
    const out = await enrichExamsWithBlockReasons(exams(blocked('1')), [], NOW);
    expect(fetchMock).toHaveBeenCalledWith(url('1'));
    expect(termsOf(out)[0]).toMatchObject({ blockReasons: [NO_CREDIT], blockReasonsAt: NOW });
  });

  it('asks nothing for a term IS lets the student sign up for, or one with no reason link', async () => {
    await enrichExamsWithBlockReasons(
      exams(blocked('1', { canRegisterNow: true }), blocked('2', { blockReasonUrl: undefined })),
      [],
      NOW
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not ask again within 24 h: the reason comes from the cache', async () => {
    const cached = exams(
      blocked('1', { blockReasons: [NO_CREDIT], blockReasonsAt: NOW - 3_600_000 })
    );
    const out = await enrichExamsWithBlockReasons(exams(blocked('1')), cached, NOW);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(termsOf(out)[0]!.blockReasons).toEqual([NO_CREDIT]);
    expect(termsOf(out)[0]!.blockReasonsAt).toBe(NOW - 3_600_000);
  });

  it('remembers across a reload: an empty in-memory list still asks nothing within 24 h', async () => {
    await enrichExamsWithBlockReasons(exams(blocked('1')), [], NOW);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // A new content script / cold app start: no cached exams, only the device's store.
    const out = await enrichExamsWithBlockReasons(exams(blocked('1')), [], NOW + 3_600_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(termsOf(out)[0]!.blockReasons).toEqual([NO_CREDIT]);
  });

  it('asks again once the reason is older than 24 h', async () => {
    const cached = exams(
      blocked('1', { blockReasons: ['old'], blockReasonsAt: NOW - BLOCK_REASON_TTL_MS - 1 })
    );
    const out = await enrichExamsWithBlockReasons(exams(blocked('1')), cached, NOW);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(termsOf(out)[0]!.blockReasons).toEqual([NO_CREDIT]);
  });

  it('a granted zápočet wins over the cache: no reason once IS offers the sign-up', async () => {
    const cached = exams(blocked('1', { blockReasons: [NO_CREDIT], blockReasonsAt: NOW }));
    const fresh = exams(blocked('1', { canRegisterNow: true, blockReasonUrl: undefined }));
    const out = await enrichExamsWithBlockReasons(fresh, cached, NOW);
    expect(termsOf(out)[0]!.blockReasons).toBeUndefined();
  });

  it('asks again within 24 h when the remembered reason is no longer true', async () => {
    const NOT_YET =
      'Na tento termín se ještě nelze přihlašovat. Přihlášení bude možné od 10. 12. 2026 09:00.';
    const cached = exams(
      blocked('1', { blockReasons: [NOT_YET], blockReasonsAt: NOW - 3_600_000 })
    );
    const out = await enrichExamsWithBlockReasons(exams(blocked('1')), cached, NOW);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(termsOf(out)[0]!.blockReasons).toEqual([NO_CREDIT]);
  });

  it('a failed read leaves the term without a reason and is asked again next sync', async () => {
    fetchMock.mockRejectedValueOnce(new Error('login page'));
    const first = await enrichExamsWithBlockReasons(exams(blocked('1')), [], NOW);
    expect(termsOf(first)[0]!.blockReasons).toBeUndefined();
    await enrichExamsWithBlockReasons(exams(blocked('1')), first, NOW + 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('asks at most three at a time', async () => {
    let inFlight = 0;
    let peak = 0;
    fetchMock.mockImplementation(async () => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return [NO_CREDIT];
    });
    const many = Array.from({ length: 8 }, (_, i) => blocked(String(i)));
    const out = await enrichExamsWithBlockReasons(exams(...many), [], NOW);
    expect(peak).toBe(3);
    expect(termsOf(out).every((t) => t.blockReasons?.[0] === NO_CREDIT)).toBe(true);
  });
});
