import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sportCreditLabel } from '../../../services/registration/sportRules';
import { sportSemesterOf } from '../../../services/registration/sportSemester';
import { IndexedDBService } from '../../../services/storage';
import { archRow, subject, sportHarness, type SportHarness } from './sportSliceHarness';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('createRegistrationSportSlice: the credit', () => {
  let h: SportHarness;

  beforeEach(() => {
    vi.mocked(IndexedDBService.set).mockClear();
    h = sportHarness();
  });

  it('"Bez kreditu" removes the credit and remembers it for the semester', async () => {
    await h.state.addSportPick('PLA');
    await h.state.setSportCreditOptOut(true);
    expect(h.picks()).toEqual(['PLA']);
    expect(h.state.registrationSport.optOut).toEqual(['1:LS 2026/2027']);
    expect(IndexedDBService.set).toHaveBeenCalledWith('meta', 'registration_sport_credit_optout', [
      '1:LS 2026/2027',
    ]);
    await h.state.addSportPick('PIL');
    expect(h.picks()).toEqual(['PLA', 'PIL']);
  });

  it('undoing "Bez kreditu" brings the credit back', async () => {
    await h.state.addSportPick('PLA');
    await h.state.setSportCreditOptOut(true);
    await h.state.setSportCreditOptOut(false);
    expect(h.state.registration.picks.map((p) => [p.code, p.after])).toEqual([
      ['PLA', undefined],
      ['KRED', 'PLA'],
    ]);
  });

  it('"Přidat kredit" adds the credit for a sport already in the arch (8d)', async () => {
    h.state.registration.page!.arch = [
      {
        code: 'STRD',
        name: 'Street dance',
        subjectId: '9',
        faculty: 'CSA',
        required: false,
        credits: 0,
        insertedAt: '',
        limit: null,
        rank: 8,
        rowId: '9',
        met: true,
        reasons: [],
        exemption: null,
      },
    ];
    await h.state.addSportCredit();
    expect(h.picks()).toEqual(['KRED']);
  });

  it('removing the sport removes a credit left with no sport', async () => {
    await h.state.addSportPick('PLA');
    h.state.removeSportPick('PLA');
    expect(h.picks()).toEqual([]);
  });

  it('removing the sport with the credit hands the credit to the next picked sport', async () => {
    await h.state.addSportPick('PLA');
    await h.state.addSportPick('PIL');
    h.state.removeSportPick('PLA');
    await vi.waitFor(() =>
      expect(h.state.registration.picks.map((p) => [p.code, p.after])).toEqual([
        ['PIL', undefined],
        ['KRED', 'PIL'],
      ])
    );
  });

  it('"Přidat kredit" for a sport in the arch is a plain pick, sent at once', async () => {
    h.state.registration.page!.arch = [archRow('STRD')];
    await h.state.addSportCredit();
    expect(h.state.registration.picks.map((p) => [p.code, p.after])).toEqual([['KRED', undefined]]);
  });

  it('"Přidat kredit" adds nothing when there is no sport to ride with', async () => {
    await h.state.addSportCredit();
    expect(h.picks()).toEqual([]);
  });

  it('"Bez kreditu" is read before the credit is added from 8d', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValueOnce(['1:LS 2026/2027']);
    h.state.registration.page!.arch = [archRow('STRD')];
    await h.state.loadSportCreditOptOut();
    expect(h.state.registrationSport.optOut).toEqual(['1:LS 2026/2027']);
    await h.state.addSportCredit();
    expect(h.picks()).toEqual([]);
  });

  it('removing the sport in Registrace hands its credit to the next picked sport', async () => {
    await h.state.addSportPick('PLA');
    await h.state.addSportPick('PIL');
    h.state.removeRegistrationPick('PLA');
    await vi.waitFor(() =>
      expect(h.state.registration.picks.map((p) => [p.code, p.after])).toEqual([
        ['PIL', undefined],
        ['KRED', 'PIL'],
      ])
    );
  });

  it('removing the credit row alone does not bring it back', async () => {
    await h.state.addSportPick('PLA');
    h.state.removeRegistrationPick('KRED');
    await new Promise((r) => setTimeout(r, 0));
    expect(h.picks()).toEqual(['PLA']);
  });

  it('a credit still being looked up after "Nechat bez kreditu" is not added', async () => {
    let release: () => void = () => {};
    h.search.mockImplementation(async (_ctx: unknown, text: string) => {
      if (text.startsWith('KRED')) await new Promise<void>((r) => (release = r));
      return { results: [subject(text)], page: h.state.registration.page };
    });
    h.state.registration.page!.arch = [archRow('STRD')];
    const adding = h.state.addSportCredit();
    await vi.waitFor(() => expect(h.state.registrationSport.resolving).toBe('KRED'));
    await h.state.setSportCreditOptOut(true);
    release();
    await adding;
    expect(h.picks()).toEqual([]);
  });

  it('undoing "Bez kreditu" keeps the credit on the sport it rides with', async () => {
    await h.state.addSportPick('PLA');
    await h.state.addSportPick('PIL');
    await h.state.setSportCreditOptOut(true);
    await h.state.setSportCreditOptOut(false);
    const sem = sportSemesterOf(h.state);
    const after = h.state.registration.picks.find((p) => p.code === 'KRED')?.after;
    expect(after).toBeDefined();
    expect(sportCreditLabel(after!, sem)).toBe('credit');
  });

  it("v1's removal hands a credit that left with its sport back to the sport slice", () => {
    const v1 = readFileSync(
      resolve(process.cwd(), 'src/store/slices/createRegistrationSlice.ts'),
      'utf8'
    );
    const remove = v1.slice(v1.indexOf('removeRegistrationPick: (code)'));
    // Before the sender is armed: no send can start between the removal and the handover.
    expect(remove.indexOf('reattachSportCredit(')).toBeGreaterThan(0);
    expect(remove.indexOf('reattachSportCredit(')).toBeLessThan(remove.indexOf('arm();'));
  });

  it('adding the credit leaves the sports in their order', async () => {
    await h.state.addSportPick('PLA');
    await h.state.addSportPick('PIL');
    h.state.removeRegistrationPick('KRED');
    await h.state.addSportCredit();
    expect(h.picks()).toEqual(['PLA', 'KRED', 'PIL']);
  });

  it('a failed read of "Bez kreditu" adds no credit and is tried again', async () => {
    vi.mocked(IndexedDBService.get).mockRejectedValueOnce(new Error('idb'));
    await h.state.addSportPick('PLA');
    expect(h.picks()).toEqual(['PLA']);
    expect(h.state.registrationSport.optOutLoaded).toBe(false);
    await h.state.loadSportCreditOptOut();
    expect(h.state.registrationSport.optOutLoaded).toBe(true);
  });

  it('the credit moves to the next sport at once, without asking IS again', async () => {
    await h.state.addSportPick('PLA');
    await h.state.addSportPick('PIL');
    h.search.mockClear();
    h.state.removeRegistrationPick('PLA');
    expect(h.state.registration.picks.map((p) => [p.code, p.after])).toEqual([
      ['PIL', undefined],
      ['KRED', 'PIL'],
    ]);
    expect(h.search).not.toHaveBeenCalled();
  });
});
