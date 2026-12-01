import { describe, it, expect, vi, beforeEach } from 'vitest';

const fetchUsageStats = vi.hoisted(() => vi.fn());
vi.mock('../../../api/usageStats', () => ({ fetchUsageStats }));
const fetchUsageRetention = vi.hoisted(() => vi.fn());
vi.mock('../../../api/usageRetention', () => ({ fetchUsageRetention }));
const fetchUsageProgrammes = vi.hoisted(() => vi.fn());
vi.mock('../../../api/usageProgrammes', () => ({ fetchUsageProgrammes }));
const fetchSchoolStats = vi.hoisted(() => vi.fn());
vi.mock('../../../api/schoolStats', () => ({ fetchSchoolStats }));
const fetchSchoolInstalls = vi.hoisted(() => vi.fn());
vi.mock('../../../api/schoolInstalls', () => ({ fetchSchoolInstalls }));

import { useAppStore } from '../../useAppStore';

const stats = {
  today: 86,
  d7: 420,
  d30: 426,
  daily: [{ day: '2026-09-15', active: 86, newDevices: 21, returningDevices: 65 }],
  byPlatform: [],
  byFaculty: [],
  day: { day: '2026-09-15', active: 86, newDevices: 21, returningDevices: 65, byPlatform: [] },
};

describe('createAdminStatsSlice', () => {
  beforeEach(() => {
    fetchUsageStats.mockReset().mockResolvedValue(stats);
    fetchUsageRetention.mockReset().mockResolvedValue(null);
    fetchUsageProgrammes.mockReset().mockResolvedValue(null);
    fetchSchoolStats.mockReset().mockResolvedValue(null);
    fetchSchoolInstalls.mockReset().mockResolvedValue(null);
    useAppStore.setState({
      adminSchoolInstalls: null,
      adminSchoolStats: null,
      adminRetention: null,
      adminProgrammes: null,
      adminStats: null,
      adminStatsDay: null,
      adminStatsRequestId: 0,
    } as never);
  });

  it('loads the school card beside the usage numbers, and a failed read keeps what is shown', async () => {
    const school = { regulars: 1990 };
    fetchSchoolStats.mockResolvedValueOnce(school);
    await useAppStore.getState().loadAdminStats();
    await vi.waitFor(() => expect(useAppStore.getState().adminSchoolStats).toBe(school));

    fetchSchoolStats.mockResolvedValueOnce(null);
    await useAppStore.getState().loadAdminStats();
    await vi.waitFor(() => expect(fetchSchoolStats).toHaveBeenCalledTimes(2));
    expect(useAppStore.getState().adminSchoolStats).toBe(school);
  });

  // The installs card is on the desktop console only, and the phone console
  // shares loadAdminStats: it must not pay for a read it never shows.
  it('loads installs per school only when asked, and a failed read keeps what is shown', async () => {
    await useAppStore.getState().loadAdminStats();
    expect(fetchSchoolInstalls).not.toHaveBeenCalled();

    const installs = { schools: [{ school: 'vse', today: 5, d7: 9, d30: 12 }] };
    fetchSchoolInstalls.mockResolvedValueOnce(installs);
    await useAppStore.getState().loadAdminSchoolInstalls();
    expect(useAppStore.getState().adminSchoolInstalls).toBe(installs);

    await useAppStore.getState().loadAdminSchoolInstalls();
    expect(useAppStore.getState().adminSchoolInstalls).toBe(installs);
  });

  // The tab and the ↻ both load it: an older answer landing last must not
  // replace a newer one.
  it('keeps the newest installs answer when two reads overlap', async () => {
    let answerFirst: (v: unknown) => void = () => {};
    const older = { schools: [{ school: 'vse', today: 1, d7: 1, d30: 1 }] };
    const newer = { schools: [{ school: 'vse', today: 7, d7: 7, d30: 7 }] };
    fetchSchoolInstalls
      .mockImplementationOnce(() => new Promise((r) => (answerFirst = r)))
      .mockResolvedValueOnce(newer);

    const first = useAppStore.getState().loadAdminSchoolInstalls();
    await useAppStore.getState().loadAdminSchoolInstalls();
    answerFirst(older);
    await first;

    expect(useAppStore.getState().adminSchoolInstalls).toBe(newer);
  });

  it('asks for today when no day is picked', async () => {
    await useAppStore.getState().loadAdminStats();

    expect(fetchUsageStats).toHaveBeenCalledWith(30, undefined);
    expect(useAppStore.getState().adminStats).toEqual(stats);
  });

  it('picking a day keeps it and refetches for it', async () => {
    await useAppStore.getState().selectAdminStatsDay('2026-09-14');

    expect(fetchUsageStats).toHaveBeenLastCalledWith(30, '2026-09-14');
    expect(useAppStore.getState().adminStatsDay).toBe('2026-09-14');
  });

  // Two quick clicks on the chart race. Without a guard the SLOWER response
  // wins simply by landing last, and the panel then shows one day's numbers
  // under another day's heading — the drill-down silently lying about which
  // day it is describing.
  it('lets the newest request win, however the responses interleave', async () => {
    const slow = { ...stats, today: 111 };
    const fast = { ...stats, today: 222 };
    let releaseSlow: (v: unknown) => void = () => {};
    fetchUsageStats
      .mockImplementationOnce(() => new Promise((r) => (releaseSlow = r)))
      .mockResolvedValueOnce(fast);

    const first = useAppStore.getState().selectAdminStatsDay('2026-09-13');
    const second = useAppStore.getState().selectAdminStatsDay('2026-09-14');
    await second;
    releaseSlow(slow);
    await first;

    expect(useAppStore.getState().adminStats?.today).toBe(222);
    expect(useAppStore.getState().adminStatsDay).toBe('2026-09-14');
    expect(useAppStore.getState().adminStatsLoading).toBe(false);
  });

  // A failed refetch used to be indistinguishable from a successful empty one:
  // the old slice spread `...(stats ? {...} : {})`, silently keeping the stale
  // payload on screen. Keeping it is right, but the day must not move to one
  // the displayed payload never described.
  it('does not move the selected day when the refetch fails', async () => {
    await useAppStore.getState().loadAdminStats();
    fetchUsageStats.mockResolvedValue(null);

    await useAppStore.getState().selectAdminStatsDay('2026-09-14');

    expect(useAppStore.getState().adminStatsDay).toBeNull();
    expect(useAppStore.getState().adminStats).toEqual(stats);
    expect(useAppStore.getState().adminStatsLoading).toBe(false);
  });

  // Retention comes from its own RPC: it loads beside the usage numbers, and a
  // failed read keeps what is already on screen instead of blanking it.
  it('loads retention alongside, and keeps it when a refetch fails', async () => {
    const retention = { regularsEver: 2435, goneQuiet: 97 };
    fetchUsageRetention.mockResolvedValueOnce(retention).mockResolvedValueOnce(null);

    await useAppStore.getState().loadAdminStats();
    await vi.waitFor(() => expect(useAppStore.getState().adminRetention).toEqual(retention));

    await useAppStore.getState().loadAdminStats();
    await vi.waitFor(() => expect(fetchUsageRetention).toHaveBeenCalledTimes(2));
    expect(useAppStore.getState().adminRetention).toEqual(retention);
  });

  // The programme breakdown (spec 2026-10-09) is a third independent read, over
  // the last 7 days: the figure partner pitches quote.
  it('loads the programme breakdown alongside, and keeps it when a refetch fails', async () => {
    const groups = [{ key: 'PEF B-OI', devices: 312 }];
    fetchUsageProgrammes.mockResolvedValueOnce(groups).mockResolvedValueOnce(null);

    await useAppStore.getState().loadAdminStats();
    await vi.waitFor(() => expect(useAppStore.getState().adminProgrammes).toEqual(groups));
    expect(fetchUsageProgrammes).toHaveBeenCalledWith(7);

    await useAppStore.getState().loadAdminStats();
    await vi.waitFor(() => expect(fetchUsageProgrammes).toHaveBeenCalledTimes(2));
    expect(useAppStore.getState().adminProgrammes).toEqual(groups);
  });
});
