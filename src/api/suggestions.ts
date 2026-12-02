import { supabase } from '@/services/spolky/supabaseClient';
import { logError } from '@/utils/reportError';
import { getBrowserInfo } from '@/utils/browserInfo';
import { getAppVersion } from '@/utils/appIdentity';
import { IndexedDBService } from '@/services/storage';
import { isAppView, type AppView } from '@/types/app';
import { useAppStore } from '@/store/useAppStore';
import { readPhoneViewport } from '@/hooks/ui/usePhoneViewport';
import { reportEnvironment } from '@/utils/reportEnvironment';
import { currentSchool } from '@/utils/school';
import type {
  ReportScreen,
  SuggestionDraft,
  SuggestionPayload,
  SubmitResult,
  SuggestionAttachmentsDraft,
} from '@/types/suggestions';
import { DEV_SOCIETY } from '@/utils/mock/devSociety';

// The host URL is deliberately NOT sent: on IS it carries
// studium=/obdobi=/predmet=/termin=, which sanitize.ts redacts wholesale for
// telemetry. The screen is the useful half with none of the risk.
export function resolveScreen(raw: unknown): AppView {
  return isAppView(raw) ? raw : 'calendar';
}

export function buildSuggestionPayload(
  draft: SuggestionDraft,
  screen: ReportScreen
): SuggestionPayload {
  const browser = getBrowserInfo();
  return {
    ...draft,
    screen,
    // getAppVersion, not the extension manifest alone: off the extension — the
    // whole phone app — the manifest is unavailable and a local fallback would
    // label every report from a phone '0.0.0'.
    ext_version: getAppVersion(),
    browser_name: browser.name,
    browser_version: browser.version,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
  };
}

// Read here rather than passed in, so FeedbackModal works identically on the
// desktop and in the mobile sheet stack, which has no route prop to drill.
//
// The phone's screen is its tab. `meta.reis_current_view` belongs to the
// desktop tree: useAppLogic still runs above the phone fork, and on the phone
// the only thing that moves its view is a map focus — so reading the key there
// reported every phone and iPad report from 5.3.0 as "map".
//
// But the only GENERAL entry point on the phone is a row on the Profil tab, so
// the bare tab said `profile` for nearly every report from 5.4.0 on. From
// Profil the screen is the tab the student came from; a report opened in place
// (ReportMissingLink, the exam-failure toast) keeps the tab it was opened on.
async function currentScreen(): Promise<ReportScreen> {
  try {
    if (readPhoneViewport()) {
      const { mobileTab, lastNonProfileTab } = useAppStore.getState();
      return mobileTab === 'profile' ? lastNonProfileTab : mobileTab;
    }
  } catch {
    // No platform installed: not the phone app, so the desktop answer stands.
  }
  try {
    return resolveScreen(await IndexedDBService.get('meta', 'reis_current_view'));
  } catch {
    return 'calendar';
  }
}

/**
 * Writes a suggestion through the `submit_suggestion_v6` RPC: a SECURITY
 * DEFINER function granted to `anon`, because an anonymous write needs no
 * shared secret. This is the ONLY thing reIS sends that a student composed.
 * v3 adds the platform and OS the report was sent from, v4 the school, v5 an
 * IS page, v6 several. v1–v5 stay deployed for builds that have not updated.
 *
 * `attachments` is what the student chose to add: a screenshot they picked,
 * only if they chose to, the cleaned diagnostics, and an IS page they saw
 * cleaned and chose to send (UIS spec §5). None
 * is ever gathered here on its own initiative. The install id is deliberately
 * not sent, so a report cannot be joined to the daily-usage rows.
 *
 * There is deliberately no client credential here. A string every client
 * carries is an identifier, not a credential. Authorization is enforced
 * server-side: `suggestions` and `suggestion_attachments` are deny-all RLS with
 * no insert grant to `anon`, so the RPC is the only way a row can be written.
 *
 * The RPC answers `ok`, `ok_without_screenshot` (the text and diagnostics were
 * kept but the image was refused — malformed, oversized, not a JPEG, or the
 * hourly screenshot budget is spent), `ok_without_page` (the report was kept
 * but at least one IS page was refused: not gzip, over 2 MB, a bad or repeated
 * name, past 12 pages or 8 MB in all, or the hourly page budget is spent), `ok_without_page_or_screenshot` (both), or `rejected` (validation or the flood
 * guard — not distinguishable from here; 'rate_limited' is the honest guess,
 * and it is what the copy already tells the student).
 */
export async function submitSuggestion(
  draft: SuggestionDraft,
  attachments: SuggestionAttachmentsDraft = {}
): Promise<SubmitResult> {
  try {
    const payload = buildSuggestionPayload(draft, await currentScreen());
    const env = await reportEnvironment().catch(() => ({ platform: '', os: '' }));
    const screenshot = attachments.screenshotBase64 ?? null;
    // One page from a screen, or every page for a school (UIS spec §5.1).
    const pages = [
      ...(attachments.page ? [attachments.page] : []),
      ...(attachments.pages ?? []),
    ].map((p) => ({ name: p.name, gz: p.gzipBase64 }));
    // The dev webapp runs on a snapshot of a real student's IS and a made-up
    // identity: its PAGES never leave for the real backend (dev:web routes
    // writes to memory, see utils/mock/devSociety); the rest of the report goes
    // as it always has. Stripped from every build.
    const withheld = DEV_SOCIETY && pages.length > 0;
    if (withheld) {
      console.info('[reIS dev] pages not posted:', pages.map((p) => p.name).join(', '));
    }
    const page = !withheld && pages.length > 0;
    const { data, error } = await supabase.rpc('submit_suggestion_v6', {
      // Which school's IS the report is about; the build's, never the student's.
      p_school: currentSchool.id,
      p_type: payload.type,
      p_title: payload.title,
      p_body: payload.body,
      p_screen: payload.screen,
      p_contact: payload.contact ?? null,
      p_ext_version: payload.ext_version,
      p_browser_name: payload.browser_name,
      p_browser_version: payload.browser_version,
      p_viewport: payload.viewport,
      p_platform: env.platform,
      p_os_version: env.os,
      p_diagnostics: attachments.diagnostics ?? null,
      p_screenshot: screenshot,
      p_pages: page ? pages : null,
    });
    if (error) {
      logError('Api.submitSuggestion', error);
      return { ok: false, error: 'upstream' };
    }
    if (data === 'ok') return { ok: true };
    if (data === 'ok_without_page') return page ? { ok: true, pageDropped: true } : { ok: true };
    if (data === 'ok_without_page_or_screenshot') {
      return {
        ok: true,
        ...(page ? { pageDropped: true as const } : {}),
        ...(screenshot ? { screenshotDropped: true as const } : {}),
      };
    }
    if (data === 'ok_without_screenshot') {
      return screenshot ? { ok: true, screenshotDropped: true } : { ok: true };
    }
    return { ok: false, error: 'rate_limited' };
  } catch (err) {
    logError('Api.submitSuggestion', err);
    return { ok: false, error: 'offline' };
  }
}
