import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore';

const { hasDataConsent, rpc, isHarnessEnabled } = vi.hoisted(() => ({
  isHarnessEnabled: vi.fn<(...args: unknown[]) => boolean>(() => false),
  hasDataConsent: vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => true),
  rpc: vi.fn<(...args: unknown[]) => Promise<{ error: { message: string } | null }>>(async () => ({
    error: null,
  })),
}));

vi.mock('../../services/spolky/supabaseClient', () => ({
  supabase: { rpc: (...a: unknown[]) => rpc(...a) },
}));
vi.mock('../../services/identity/installId', () => ({
  getInstallId: async () => 'install-1',
}));
// A real student's build unless a test says otherwise — vitest itself runs with
// DEV true, so without this every assertion below would exercise the harness
// branch and prove nothing about what reIS actually sends.
// Firefox's data-consent toggle. Granted unless a test says otherwise, which is
// also what every non-Firefox browser and the apps answer.
vi.mock('../../utils/firefoxDataConsent', () => ({
  hasDataConsent: (...a: unknown[]) => hasDataConsent(...a),
}));
vi.mock('../../utils/harnessEnabled', () => ({
  isHarnessEnabled: (...a: unknown[]) => isHarnessEnabled(...a),
}));
// The school this build is for. MENDELU unless a test says otherwise.
const school = vi.hoisted(() => {
  const s = { id: 'mendelu' as string, counts: true };
  const currentSchool = {
    get id() {
      return s.id;
    },
    has: (f: string) => (f === 'usageCounts' ? s.counts : true),
  };
  return { currentSchool, s };
});
// Over the real module: its other exports (schoolOrigin for BASE_URL, the
// database name) stay real and MENDELU.
vi.mock('../../utils/school', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...school,
}));

import {
  __resetCountedOpensForTests,
  __forgetCountedOpensMemoryForTests,
} from '../../services/spolky/countedOpens';
import { schoolFor } from '../../utils/school';
import { SCHOOL_PROFILES } from '../../utils/schoolProfiles';
import {
  trackFeatureSignal,
  trackMapEventView,
  __resetFeatureSignalsForTests,
} from '../featureUsage';

describe('featureUsage', () => {
  beforeEach(async () => {
    __resetFeatureSignalsForTests();
    await __resetCountedOpensForTests();
    isHarnessEnabled.mockReturnValue(false);
    hasDataConsent.mockResolvedValue(true);
    school.s.id = 'mendelu';
    school.s.counts = true;
  });

  it("sends the build's school with the signal", async () => {
    school.s.id = 'vse';

    await trackFeatureSignal('map_dwell_3s');

    expect(rpc).toHaveBeenCalledWith('track_feature_usage_v2', {
      p_install_id: 'install-1',
      p_feature: 'map_dwell_3s',
      p_school: 'vse',
    });
  });

  // The popup and the background run as MENDELU; the count is about the
  // school they name.
  it('labels the count with the school passed in, and asks that school about counts', async () => {
    const czu = { ...schoolFor(SCHOOL_PROFILES.czu), has: () => false };

    await trackFeatureSignal('map_dwell_3s', czu);
    expect(rpc).not.toHaveBeenCalled();

    await trackFeatureSignal('map_dwell_3s', { ...czu, has: () => true });
    expect(rpc).toHaveBeenCalledWith('track_feature_usage_v2', {
      p_install_id: 'install-1',
      p_feature: 'map_dwell_3s',
      p_school: 'czu',
    });
  });

  it('counts the same signal once per school, so two schools switched on both count', async () => {
    await trackFeatureSignal('map_dwell_3s', schoolFor(SCHOOL_PROFILES.czu));
    await trackFeatureSignal('map_dwell_3s', schoolFor(SCHOOL_PROFILES.vse));
    await trackFeatureSignal('map_dwell_3s', schoolFor(SCHOOL_PROFILES.vse));
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('sends nothing from a build whose own school has no counts, whatever school it names', async () => {
    school.s.counts = false;
    await trackFeatureSignal('map_dwell_3s', schoolFor(SCHOOL_PROFILES.czu));
    expect(rpc).not.toHaveBeenCalled();
  });

  afterEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({ demoMode: false });
  });

  // The per-school VŠE build: it sends reIS nothing, a screen signal included.
  it('sends nothing for a school without usage counts', async () => {
    school.s.counts = false;

    await expect(trackFeatureSignal('screen_calendar')).resolves.toBe(true);

    expect(rpc).not.toHaveBeenCalled();
  });

  it('sends the install id and the signal label, and nothing else', async () => {
    await trackFeatureSignal('map_dwell_3s');

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('track_feature_usage_v2', {
      p_install_id: 'install-1',
      p_feature: 'map_dwell_3s',
      p_school: 'mendelu',
    });
  });

  // The dwell signal answers "how many installs looked at the map today". A
  // student who leaves and comes back five times is still one of them, and
  // `trackDailyUsage` already paid for this lesson: an unlatched write under
  // StrictMode doubled open_count for every device.
  it('sends each signal at most once per app session', async () => {
    await trackFeatureSignal('map_dwell_3s');
    await trackFeatureSignal('map_dwell_3s');
    await trackFeatureSignal('map_dwell_3s');

    expect(rpc).toHaveBeenCalledTimes(1);
  });

  // notifications_granted is a state counted once per calendar day (spec
  // 2026-12-10): an app alive overnight must count day two, the rest keep the
  // session latch.
  describe('the per-day latch', () => {
    afterEach(() => vi.useRealTimers());
    const sends = (label: string) =>
      rpc.mock.calls.filter(([, a]) => (a as { p_feature: string }).p_feature === label).length;

    it('counts once a day, and again after local midnight in the same session', async () => {
      rpc.mockClear();
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 11, 10, 23, 50));
      await trackFeatureSignal('notifications_granted', undefined, { perDay: true });
      await trackFeatureSignal('notifications_granted', undefined, { perDay: true });
      expect(sends('notifications_granted')).toBe(1);
      vi.setSystemTime(new Date(2026, 11, 11, 0, 10));
      await trackFeatureSignal('notifications_granted', undefined, { perDay: true });
      expect(sends('notifications_granted')).toBe(2);
    });

    it('leaves a session-latched label at once per session over midnight', async () => {
      rpc.mockClear();
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 11, 10, 23, 50));
      await trackFeatureSignal('map_dwell_3s');
      vi.setSystemTime(new Date(2026, 11, 11, 0, 10));
      await trackFeatureSignal('map_dwell_3s');
      expect(sends('map_dwell_3s')).toBe(1);
    });
  });

  it('keeps the three signals independent of one another', async () => {
    await trackFeatureSignal('map_dwell_3s');
    await trackFeatureSignal('eduroam_wifi_configured');
    await trackFeatureSignal('eduroam_profile_delivered');

    expect(rpc).toHaveBeenCalledTimes(3);
  });

  // One bad moment of campus wi-fi must not cost this install its place in the
  // day's count for the rest of the session.
  it('retries after a failed write rather than latching on it', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'network' } });

    await trackFeatureSignal('map_dwell_3s');
    await trackFeatureSignal('map_dwell_3s');

    expect(rpc).toHaveBeenCalledTimes(2);
  });

  // A caller can tell a failed write from a settled one, and retry later.
  it('reports a failed write as not delivered, and anything else as settled', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'network' } });
    await expect(trackFeatureSignal('map_dwell_3s')).resolves.toBe(false);
    await expect(trackFeatureSignal('map_dwell_3s')).resolves.toBe(true);
    // Declined consent is the student's answer, not a failure to retry.
    hasDataConsent.mockResolvedValue(false);
    await expect(trackFeatureSignal('eduroam_wifi_configured')).resolves.toBe(true);
  });

  it('writes nothing in demo mode', async () => {
    useAppStore.setState({ demoMode: true });

    await trackFeatureSignal('map_dwell_3s');
    await trackMapEventView('event-1');

    expect(rpc).not.toHaveBeenCalled();
  });

  // check:app loads the built app in a real browser and fails the PR if it
  // writes to Supabase. A dev server and the Vercel preview are not installs.
  it('writes nothing from the dev server or the preview build', async () => {
    isHarnessEnabled.mockReturnValue(true);

    await trackFeatureSignal('map_dwell_3s');
    await trackMapEventView('event-1');

    expect(rpc).not.toHaveBeenCalled();
  });

  it('bumps the map-view counter with an event id and no identity at all', async () => {
    await trackMapEventView('event-1');

    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(fn).toBe('increment_event_map_view');
    expect(args).toEqual({ row_id: 'event-1' });
    expect(JSON.stringify(args)).not.toContain('install');
  });

  // Reopening the same card is the same student looking at the same event.
  it('counts an event once per session however often its card is reopened', async () => {
    await trackMapEventView('event-1');
    await trackMapEventView('event-1');
    await trackMapEventView('event-2');

    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('retries an event view after a failed write', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'network' } });

    await trackMapEventView('event-1');
    await trackMapEventView('event-1');

    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('sends no signal on Firefox while the technical-data toggle is off', async () => {
    hasDataConsent.mockResolvedValue(false);
    await trackFeatureSignal('map_dwell_3s');
    expect(hasDataConsent).toHaveBeenCalledWith('technicalAndInteraction');
    expect(rpc).not.toHaveBeenCalled();
    // …and does not latch, so turning the toggle back on counts this session.
    hasDataConsent.mockResolvedValue(true);
    await trackFeatureSignal('map_dwell_3s');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  // No identifier does not make it exempt: Mozilla counts interaction metrics as
  // technicalAndInteraction data, and the student opened a card, not a counter.
  it('bumps no map-view counter on Firefox while the technical-data toggle is off', async () => {
    hasDataConsent.mockResolvedValue(false);
    await trackMapEventView('event-1');
    expect(hasDataConsent).toHaveBeenCalledWith('technicalAndInteraction');
    expect(rpc).not.toHaveBeenCalled();
    hasDataConsent.mockResolvedValue(true);
    await trackMapEventView('event-1');
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  // "Opened" means this device opened the event, not that it did so this
  // session: the session latch resets on every launch, this one does not.
  it('counts a device once per event, even after a restart', async () => {
    await trackMapEventView('event-1');
    __resetFeatureSignalsForTests();
    __forgetCountedOpensMemoryForTests();
    await trackMapEventView('event-1');

    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('leaves the device free to count again when the write fails', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'down' } });
    await trackMapEventView('event-1');
    await trackMapEventView('event-1');

    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('writes nothing for an event this device was already counted for, consent or not', async () => {
    await trackMapEventView('event-1');
    __resetFeatureSignalsForTests();
    rpc.mockClear();
    hasDataConsent.mockResolvedValue(false);
    await trackMapEventView('event-1');

    expect(rpc).not.toHaveBeenCalled();
  });
});
