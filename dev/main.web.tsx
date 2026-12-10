// FIRST: the dev webapp is MENDELU (utils/installSchoolMendelu.ts).
import '@/utils/installSchoolMendelu';
// Dev webapp entry: install the chrome shim BEFORE the app (and its transitive
// imports like icons.ts that read chrome.runtime.getURL at module eval), then
// boot the real reIS app exactly as the extension does.
import './chromeShim';

// Side-effect import, and deliberately first after chromeShim — before
// installWebPlatform, phoneOverride, and (most importantly) the app itself.
// Puts the app into demo mode on the deployed preview before anything in the
// module graph can reach the store and fire a real network call gated on
// that flag (trackDailyUsage() inside @/entrypoints/main/main's
// initializeStore()). Also see the ordering comment on
// `@/entrypoints/main/main` below, and earlyDemoMode.ts itself for why
// `bootDemoMode` at the bottom of this file is a separate, later step.
import './earlyDemoMode';

// Side-effect import: installs the web host. Must be an import, not a
// statement, for the same hoisting reason as phoneOverride below.
import './installWebPlatform';

// Side-effect import: must run BEFORE `@/entrypoints/main/main` so the phone
// override is applied before the React root renders. ES module imports hoist,
// so this only works because it appears in source order between chromeShim
// and main — see phoneOverride.ts for the override itself.
import './phoneOverride';

import '@/entrypoints/main/main';

// After the app, so it publishes the very store instance the React root renders
// from. See storeHandle.ts for why importing the module separately is not a
// reliable substitute.
import './storeHandle';

// Side-effect import: `?now=` moves the dev clock. After the app, because it
// replaces the pulse action the store was created with.
import './clockOverride';

// After the app too, and deliberately: it re-posts the snapshot once it has
// written the user params the app's own first pass had to do without. See
// snapshotUserParams.ts.
import './snapshotUserParams';

// Also after the app, so it seeds the store the React root renders from. The
// canteen menu is fetched through the content-script proxy, which does not
// exist here. See menuSeed.ts.
import './menuSeed';
// S-klub's week, the same way. See sklubMenuSeed.ts.
import './sklubMenuSeed';
// Podpořit reIS behind `?support=stub`. See supportStub.ts.
import './supportStub';
// Registrace předmětů answers from fixtures, never IS. See registrationSeed.ts.
import './registrationSeed';
// Sport in Registrace: CSA codes answered from made-up rows. See registrationSportSeed.ts.
import './registrationSportSeed';

// Last, and deliberately after the app: signs the harness in as a real society
// / reIS-admin account when credentials are configured, so the admin console
// can be tested against live Supabase instead of the in-memory dev store. Does
// nothing on a plain `npm run dev:web`. See devAdminSession.ts.
import './devAdminSession';

// Loads the deployed preview's demo data (enterDemo() + a store refresh), so
// the screens have data and stop trying to reach IS Mendelu. No-op locally.
// The flag itself is already set by now — see earlyDemoMode.ts at the top of
// this file — this only does the data loading, which needs the store and so
// cannot happen that early.
import { bootDemoMode, shouldLoadRealData, PREVIEW_DATA_URL } from './bootDemoMode';

// Zero-dependency read of the same flag `DemoBanner` renders off of — see
// `mountSnapshotAge`'s own comment for why the badge takes this as an
// argument instead of reading the store directly.
import { isDemoMode } from '../src/errors/demoMode';

// Then the snapshot's age, once the data is in — the real-data preview is
// refreshed by hand, so a stale snapshot has to be visible as stale.
//
// `lastSync` is re-read from the snapshot FILE, not the store: bootDemoMode's
// real-data branch resolves as soon as `window.postMessage` returns, before
// the app's own REIS_SYNC_UPDATE handler (useAppLogic.ts) has necessarily run
// — that handler is what would persist `lastSync` to IndexedDB
// (`meta`/`last_sync`), and it never reaches `syncStatus.lastSync` in the
// Zustand store at all (setSyncStatus there is called with `{ isSyncing }`
// only). Reading IndexedDB here would also risk a stale value on a repeat
// visit: `resetRealDataStores` deliberately excludes the `meta` store. The
// snapshot response is already cached from `loadSnapshot`'s own fetch, so this
// costs nothing extra.
void bootDemoMode(import.meta.env).then(async () => {
  if (!shouldLoadRealData(import.meta.env)) return;
  const { mountSnapshotAge } = await import('./snapshotAge');
  // `snapshot` is `any` (JSON.parse), so this annotation is the actual type —
  // not `number | undefined` — because a malformed or truncated snapshot can
  // hand back `null` (or any other JSON primitive) here. `formatSnapshotAge`
  // is what actually polices this at runtime; the annotation just has to stop
  // lying about what can arrive.
  let lastSync: string | number | null | undefined;
  try {
    const snapshot = await (await fetch(PREVIEW_DATA_URL)).json();
    lastSync = snapshot?.lastSync;
  } catch {
    // mountSnapshotAge renders "snapshot date unknown" for undefined.
  }
  mountSnapshotAge(import.meta.env, lastSync, isDemoMode());
});
