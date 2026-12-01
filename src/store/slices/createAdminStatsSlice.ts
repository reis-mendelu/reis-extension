import type { AppSlice } from '../types';
import { fetchUsageStats, type UsageStats } from '../../api/usageStats';
import { fetchFeatureStats, type FeatureStats } from '../../api/featureStats';
import { fetchUsageRetention, type UsageRetention } from '../../api/usageRetention';
import { fetchUsageProgrammes } from '../../api/usageProgrammes';
import { fetchSchoolStats, type SchoolStats } from '../../api/schoolStats';
import { fetchSchoolInstalls, type SchoolInstalls } from '../../api/schoolInstalls';
import type { UsageGroup } from '../../api/usageStats';

const WINDOW_DAYS = 30;
/** Programmes over a week: the weekly figure partner pitches quote. */
const PROGRAMME_WINDOW_DAYS = 7;

export interface AdminStatsSlice {
  adminStats: UsageStats | null;
  adminStatsLoading: boolean;
  /** ISO date of the day the drill-down is showing; null means today. */
  adminStatsDay: string | null;
  /**
   * Monotonic token deciding which request may publish its answer.
   *
   * Two quick clicks on the daily chart race, and without this the SLOWER
   * response wins by landing last — leaving one day's numbers under another
   * day's heading, a drill-down lying about which day it describes. Nothing
   * renders from it; it lives in the slice because this store owns all of the
   * app's state, ad-hoc module globals included.
   */
  adminStatsRequestId: number;
  /**
   * The three feature signals and the per-event map views, from the same tab
   * as the usage numbers above. Kept in its own field rather than folded into
   * `adminStats`: a failed feature read must not blank the usage panel, and
   * the two come from different RPCs.
   */
  adminFeatureStats: FeatureStats | null;
  /** How many regulars went quiet — its own RPC, like the feature stats above. */
  adminRetention: UsageRetention | null;
  /** Devices per faculty + programme over 7 days — its own RPC, like retention. */
  adminProgrammes: UsageGroup[] | null;
  /** The "Pro školu" card — its own RPC, like retention. */
  adminSchoolStats: SchoolStats | null;
  /** Installs per UIS school, the desktop console's card — its own RPC, like retention. */
  adminSchoolInstalls: SchoolInstalls | null;
  /** Like adminStatsRequestId, for the installs read alone: the tab and ↻ both start one. */
  adminSchoolInstallsRequestId: number;
  loadAdminStats: () => Promise<void>;
  /** Apart from loadAdminStats, which the phone console shares: only the desktop shows the card. */
  loadAdminSchoolInstalls: () => Promise<void>;
  selectAdminStatsDay: (day: string | null) => Promise<void>;
}

type Set = Parameters<AppSlice<AdminStatsSlice>>[0];
type Get = Parameters<AppSlice<AdminStatsSlice>>[1];

async function load(set: Set, get: Get, day: string | null): Promise<void> {
  const keepDayOnFailure = get().adminStatsDay;
  const request = get().adminStatsRequestId + 1;
  set({ adminStatsRequestId: request, adminStatsLoading: true });

  const stats = await fetchUsageStats(WINDOW_DAYS, day ?? undefined);

  // A newer request has started since: its answer is the current one, and it
  // owns the loading flag too — clearing it here would hide a load still
  // running.
  if (get().adminStatsRequestId !== request) return;

  // A failed refetch keeps the payload already on screen rather than blanking
  // it — but then the selected day must stay where it was too, or the drill-down
  // would claim to be showing a day the visible payload never described.
  set({
    adminStatsLoading: false,
    ...(stats ? { adminStats: stats, adminStatsDay: day } : { adminStatsDay: keepDayOnFailure }),
  });
}

/**
 * Fire-and-forget beside the usage load: the panel renders the two
 * independently, so one failing must not cost the other its numbers. A failed
 * read keeps whatever is already on screen rather than blanking it, the same
 * way `load` above does.
 */
async function loadFeatures(set: Set): Promise<void> {
  const stats = await fetchFeatureStats(WINDOW_DAYS);
  if (stats) set({ adminFeatureStats: stats });
}

/** Same contract as `loadFeatures`: independent, and a failure keeps what is shown. */
async function loadRetention(set: Set): Promise<void> {
  const retention = await fetchUsageRetention();
  if (retention) set({ adminRetention: retention });
}

/** Same contract as `loadRetention`: independent, and a failure keeps what is shown. */
async function loadProgrammes(set: Set): Promise<void> {
  const groups = await fetchUsageProgrammes(PROGRAMME_WINDOW_DAYS);
  if (groups) set({ adminProgrammes: groups });
}

/** Same contract as `loadRetention`: independent, and a failure keeps what is shown. */
async function loadSchool(set: Set): Promise<void> {
  const school = await fetchSchoolStats();
  if (school) set({ adminSchoolStats: school });
}

export const createAdminStatsSlice: AppSlice<AdminStatsSlice> = (set, get) => ({
  adminStats: null,
  adminStatsLoading: false,
  adminStatsDay: null,
  adminStatsRequestId: 0,
  adminFeatureStats: null,
  adminRetention: null,
  adminProgrammes: null,
  adminSchoolStats: null,
  adminSchoolInstalls: null,
  adminSchoolInstallsRequestId: 0,
  loadAdminStats: () => {
    void loadFeatures(set);
    void loadRetention(set);
    void loadProgrammes(set);
    void loadSchool(set);
    return load(set, get, get().adminStatsDay);
  },
  selectAdminStatsDay: (day) => load(set, get, day),
  // A failure keeps what is shown, like the loaders above, and only the newest
  // read may publish, like `load`.
  loadAdminSchoolInstalls: async () => {
    const request = get().adminSchoolInstallsRequestId + 1;
    set({ adminSchoolInstallsRequestId: request });
    const installs = await fetchSchoolInstalls();
    if (installs && get().adminSchoolInstallsRequestId === request) {
      set({ adminSchoolInstalls: installs });
    }
  },
});
