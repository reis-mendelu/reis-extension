import { supabase } from '../services/spolky/supabaseClient';
import { isDemoMode } from '../errors/demoMode';
import { getInstallId } from '../services/identity/installId';
import { getPlatform } from '../platform';
import { getUserParams } from '../utils/userParams';
import { usagePlatform, type UsagePlatform } from '../utils/usagePlatform';
import { isHarnessEnabled } from '../utils/harnessEnabled';
import { hasDataConsent } from '../utils/firefoxDataConsent';
import { baseProgramme } from '../utils/partnerAudience';
import { getAppVersion } from '../utils/appIdentity';
import { currentSchool } from '../utils/school';

/**
 * The daily install count. It identifies the DEVICE, never the student.
 *
 * It used to send `SHA-256(studentId)`, which reads as anonymisation and is
 * not: IS student ids are six or seven digits, so the whole preimage space is
 * under ten million and a rainbow table reverses the digest in seconds. That
 * made every row a recoverable student identifier sitting in Supabase, which is
 * the exact opposite of reIS's promise that student data stays on the device.
 *
 * The replacement is a random per-install UUID (see services/identity). The
 * consequence is deliberate and must be read that way in any dashboard built on
 * it: it counts INSTALLS, not people. One student on a phone and a laptop is
 * two rows, and a reinstall is a third. Where a per-person number is needed,
 * ask the student — an estimate that can be defended beats an exact number
 * that cannot.
 *
 * The extension's NPS banner (`submit_feedback`) also lived here until it was
 * retired for the console's 1–5 question in Novinky (`api/questions.ts`,
 * 2026-10). Its 131 rows stay in `feedback_responses` as history; released
 * extension builds up to 5.4.1 still call `submit_feedback` until they update.
 */
/**
 * One write per Prague day per page session, memoised the same way
 * `getInstallId` is.
 *
 * `initializeStore()` is fire-and-forgotten from a bare `useEffect(..., [])` in
 * `hooks/useAppLogic.ts`, under <StrictMode> — which double-invokes effects in
 * development builds. One boot therefore filed two `track_daily_usage` calls,
 * and `open_count` came out at roughly twice the real number: over 2026-09-02..05
 * the counts were 850 rows at exactly 2 and 315 at exactly 4, against 17 at 1
 * and 5 at 3. Guarding here rather than around `initializeStore` is deliberate:
 * that function also installs the sync subscription, and StrictMode tears the
 * first one down before the second effect runs, so an early return there can
 * leave the app with no subscription at all.
 *
 * Holding the PROMISE rather than a boolean matters: a plain latch set before
 * the write would also swallow a retry after a failure, so one bad moment of
 * campus wi-fi at boot would cost that device its place in the day's count —
 * a silent undercount of real students, which is the thing this whole change
 * exists to stop. Concurrent callers share the in-flight promise; a rejected
 * one clears itself, exactly as `services/identity/installId.ts` does.
 *
 * Keyed on the DAY because the phone app's resume handler calls this as well:
 * a Capacitor process lives in the background for days, and counting only cold
 * starts left a student who switched back to reIS every morning counted on
 * whichever day iOS last killed the app. `open_count` keeps meaning "sessions
 * that day"; a session that runs past midnight adds one more.
 */
let counted: { day: string; write: Promise<void> } | null = null;

/** Test-only: drop the once-per-day memo. */
export function __resetUsageTrackedForTests(): void {
  counted = null;
}

/** The Prague calendar day, the same day the server stamps on `usage_date`. */
function pragueDay(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(new Date());
  } catch {
    // A runtime without time-zone data: the device's own day is the same in
    // Brno, which is where nearly every one of these devices is.
    return new Date().toLocaleDateString('en-CA');
  }
}

/**
 * Faculty, platform, programme and app version are GROUP labels on
 * the same random install id — a count, not a record. Disclosed in
 * PRIVACY.md ("Daily Usage & NPS Feedback").
 */
export function trackDailyUsage(): Promise<void> {
  if (isDemoMode()) return Promise.resolve();
  // A school without the count (the per-school VŠE build, utils/school.ts)
  // sends reIS nothing at all, so nothing is attempted, not even against that
  // build's cut-off Supabase host.
  if (!currentSchool.has('usageCounts')) return Promise.resolve();

  // A dev server and the deployed preview are not installs, and counting them
  // is not a rounding error. `npm run dev:web` has no demo-mode guard — only
  // the preview build sets that flag (dev/earlyDemoMode.ts) — so every local
  // boot filed a real row against production Supabase, and every fresh browser
  // profile (each headless context in a `verify-ui` sweep) minted a new install
  // id, arriving in the admin console as another "unique install". Measured
  // 2026-09-15: all 164 rows ever labelled `platform = 'web'` were written this
  // way, none by a student.
  if (isHarnessEnabled(import.meta.env)) return Promise.resolve();

  const day = pragueDay();
  if (counted?.day === day) return counted.write;
  const entry = { day, write: Promise.resolve() };
  // Released unless the row was written, so a later call can still count
  // today — and only if it is still this day's entry.
  const release = () => {
    if (counted === entry) counted = null;
  };
  entry.write = writeDailyUsage().then((wrote) => {
    if (!wrote) release();
  }, release);
  counted = entry;
  return entry.write;
}

/** Resolves true once today's row is written, false when nothing was sent. */
async function writeDailyUsage(): Promise<boolean> {
  // Firefox: the daily count is the "technical and interaction" data its
  // install-time toggle governs. Off means this install is not counted — so
  // Firefox figures are a lower bound. Nothing is latched, so switching the
  // toggle back on counts this session at the next call.
  if (!(await hasDataConsent('technicalAndInteraction'))) return false;
  const params = await getUserParams();
  // No student, no row. The phone counts a device only after the IS login,
  // but the extension runs for anyone on is.mendelu.cz: 47 devices that never
  // named a student (mostly staff, mostly seen once) sat in the console's
  // totals until 2026-10-13. The student number is read as a gate only and is
  // never sent.
  if (!params?.studentId) return false;
  // Faculty and programme are MENDELU's labels. Every other UIS school sends
  // the count with its school and nothing else derived from the student (spec
  // 2026-12-01, Q9): a ČZU "PEF" is not MENDELU's PEF. The database drops them
  // for another school too; they are not sent in the first place.
  // By id, not a feature: these are MENDELU's own labels by definition (the
  // database whitelists MENDELU's faculties and stores them for 'mendelu' only),
  // not a capability another school could be given.
  const mendelu = currentSchool.id === 'mendelu';
  const faculty = mendelu ? (params.facultyLabel ?? null) : null;
  // The base code only ('B-OI', never 'B-OI-ZBOI'): an aggregate label like
  // faculty, disclosed in privacy/disclosures.ts and sent nowhere else.
  const programme = mendelu ? baseProgramme(params.studyProgram) : null;
  const kind = getPlatform().kind;
  // @capacitor/core imported lazily, and only on the capacitor branch, so the
  // extension bundle never pulls it in — the same reason client.ts's
  // fetchWithAuth does the same dynamic import.
  let platform: UsagePlatform;
  if (kind === 'capacitor') {
    const { Capacitor } = await import('@capacitor/core');
    platform = usagePlatform(kind, () => Capacitor.getPlatform());
  } else {
    platform = usagePlatform(kind, () => 'web');
  }

  // The release this install runs ('5.4.1'): the same string on every install
  // of that release, so a group label like platform. '0.0.0' is
  // getAppVersion's fallback for "unknown", not a release.
  const version = getAppVersion();

  // The school whose IS this runs on: one more group label, the same for
  // every student there.
  const { error } = await supabase.rpc('track_daily_usage_v2', {
    p_student_id: await getInstallId(),
    p_school: currentSchool.id,
    p_faculty: faculty,
    p_platform: platform,
    p_programme: programme,
    p_app_version: version === '0.0.0' ? null : version,
  });
  // Thrown, not swallowed: the caller above clears the memo on a rejection so
  // a later call can still count this device. Nothing about the failure is
  // reported anywhere — see the Error Reporting section of CLAUDE.md.
  if (error) throw new Error('track_daily_usage_v2 failed');
  return true;
}
