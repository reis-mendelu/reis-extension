import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexedDBService } from '../../../services/storage';
import { archRow, sportHarness, type SportHarness } from './sportSliceHarness';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('createRegistrationSportSlice: picking a sport', () => {
  let h: SportHarness;

  beforeEach(() => {
    vi.mocked(IndexedDBService.set).mockClear();
    h = sportHarness();
  });

  it('a sport is found in IS by its exact code, and brings KRED with it', async () => {
    await h.state.addSportPick('PLA');
    expect(h.search).toHaveBeenCalledWith(expect.anything(), 'PLA');
    expect(h.picks()).toEqual(['PLA', 'KRED']);
  });

  it('a second sport that semester comes without a credit', async () => {
    await h.state.addSportPick('PLA');
    await h.state.addSportPick('PIL');
    expect(h.picks()).toEqual(['PLA', 'KRED', 'PIL']);
  });

  it('Posilovna comes without a credit', async () => {
    await h.state.addSportPick('POS');
    expect(h.picks()).toEqual(['POS']);
  });

  it('after KRED the credit is KRED2', async () => {
    h.state.studyPlanDual!.cz.blocks = [
      {
        title: 'x',
        groups: [
          {
            name: 'g',
            statusDescription: '',
            subjects: [
              {
                id: '1',
                code: 'KRED',
                name: 'Sport - kredit',
                credits: 1,
                type: 'zak',
                isEnrolled: false,
                isFulfilled: true,
                enrollmentCount: 1,
                rawStatusText: '',
              },
            ],
          },
        ],
      },
    ];
    await h.state.addSportPick('VOL1');
    expect(h.picks()).toEqual(['VOL1', 'KRED2']);
  });

  it('says so when IS does not find the sport, and picks nothing', async () => {
    h.search.mockResolvedValueOnce({ results: [], page: h.state.registration.page });
    await h.state.addSportPick('PLA');
    expect(h.picks()).toEqual([]);
    expect(h.state.registrationSport.notFound).toBe('PLA');
  });

  it('a sport picked after one already in the arch brings no credit (8d owns that)', async () => {
    h.state.registration.page!.arch = [archRow('STRD')];
    await h.state.addSportPick('PIL');
    expect(h.picks()).toEqual(['PIL']);
  });

  it("the credit waits as its sport's companion, sent after it", async () => {
    await h.state.addSportPick('PLA');
    expect(h.state.registration.picks.map((p) => [p.code, p.after])).toEqual([
      ['PLA', undefined],
      ['KRED', 'PLA'],
    ]);
  });
});
