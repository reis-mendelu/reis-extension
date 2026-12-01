import type { MenuSlice, AppSlice, Language } from '../types';
import { fetchMenu } from '../../api/menu';
import { currentSchool } from '../../utils/school';
import { saveMenzaHours, clearMenzaHours } from '../../api/menzaHoursAdmin';
import {
  applyHoursOverrides,
  scrapedHoursOf,
  type MenzaHoursOverrides,
} from '../../utils/menzaHours';

/**
 * Which request is the newest. Module-scoped rather than store state because
 * nothing renders it and nothing outside this file may reason about it — it
 * exists only so a response can ask "am I still the one being waited for".
 *
 * It answers that question where `menuLanguage` cannot: two requests for the
 * SAME language carry the same stamp, so a cz → en → cz cycle leaves an
 * obsolete Czech request that a language-only check waves through. The stamp
 * still owns the REQUEST guard, which is a different question — "is the menu
 * in hand the right one" — and a counter must not be used for that, or two
 * triggers for one language would stop collapsing into a single request.
 */
let latestRequest = 0;

/**
 * A resume that arrived while a request was in flight, and its gap. That
 * request may be the boot fetch about to fail (a dozing phone holds it until
 * it times out), so the resume is not dropped: it runs once the request
 * settles, where the freshness check skips it if the request succeeded.
 */
let recheckGap: number | null = null;

export const createMenuSlice: AppSlice<MenuSlice> = (set, get) => {
  const request = async (lang: Language) => {
    const id = ++latestRequest;
    // The language of the menu in hand, for a failed refresh that keeps it.
    const keptLanguage = get().menuLanguage;
    set({ menuLoading: true, menuError: false, menuLanguage: lang });
    try {
      const page = await fetchMenu(lang);
      // Something started a newer request while this was in flight, so this
      // body is for a question nobody is asking any more. Dropping it matters
      // in both directions: committing it would show a menu the student has
      // moved on from AND clear `menuLoading` out from under the request that
      // is still pending. The newest request owns the flags from here.
      if (id !== latestRequest) return;
      // An unknown answer (null) keeps the overrides already in hand: a bad
      // connection must not turn a corrected set of hours back into SKM's.
      const overrides: MenzaHoursOverrides = page.overrides ?? get().menzaHoursOverrides;
      const scraped = scrapedHoursOf(page.outlets, page.pizzeria);
      const shown = applyHoursOverrides(page.outlets, page.pizzeria, scraped, overrides, lang);
      set({
        menu: shown.outlets,
        pizzeria: shown.pizzeria,
        menuScrapedHours: scraped,
        menzaHoursOverrides: overrides,
        menuLoading: false,
        menuFetchedAt: Date.now(),
      });
      await recheck();
    } catch {
      // The same, and this is the half that bites hardest: a stale rejection
      // used to raise `menuError` for a request that then succeeded, leaving
      // good data behind an "unavailable" state, because the popover reads
      // `menuError` before it reads `menu`.
      if (id !== latestRequest) return;
      // A failed REFRESH keeps the menu it replaces: last week's is still right
      // for the days it covers, and "unavailable" over it would hide them. It
      // keeps that menu's language too, or a Czech menu would pass the
      // freshness check as an answer to English.
      if (get().menu) set({ menuLoading: false, menuLanguage: keptLanguage });
      else set({ menuLoading: false, menuError: true });
      await recheck();
    }
  };

  const recheck = async () => {
    if (recheckGap === null) return;
    const gap = recheckGap;
    recheckGap = null;
    await refreshIfStale(gap);
  };

  // Capacitor's second chance, called on resume (capacitor/startApp.ts). The
  // boot fetch is the only other request: one that failed — the app started
  // while the phone dozed and its network was cut — left no menu and no chef
  // hat for the session, and a process alive for days kept last week's menu
  // after SKM moved on. A failed or missing menu is retried whatever its age;
  // a good one only once it is older than `minGapMs`, like the map events.
  // An empty scrape counts as missing: it is no menu, not a fresh one.
  const refreshIfStale = async (minGapMs: number) => {
    const s = get();
    if (s.demoMode) return;
    if (s.menuLoading) {
      recheckGap = minGapMs;
      return;
    }
    const fresh =
      !!s.menu?.length &&
      s.menuLanguage === s.language &&
      s.menuFetchedAt !== null &&
      Date.now() - s.menuFetchedAt < minGapMs;
    if (fresh) return;
    await request(s.language);
  };

  return {
    menu: null,
    pizzeria: null,
    menuLoading: false,
    menuError: false,
    menuLanguage: null,
    menuFetchedAt: null,
    menuScrapedHours: {},
    menzaHoursOverrides: {},

    setMenzaHours: async (outlet, hours) => {
      const ok = hours ? await saveMenzaHours(outlet, hours) : await clearMenzaHours(outlet);
      if (!ok) return false;
      const { [outlet]: _dropped, ...rest } = get().menzaHoursOverrides;
      const overrides = hours ? { ...rest, [outlet]: hours } : rest;
      const { menu, pizzeria, menuScrapedHours, menuLanguage, language } = get();
      const shown = applyHoursOverrides(
        menu,
        pizzeria,
        menuScrapedHours,
        overrides,
        menuLanguage ?? language
      );
      set({ menzaHoursOverrides: overrides, menu: shown.outlets, pizzeria: shown.pizzeria });
      return true;
    },

    fetchMenu: async () => {
      // The menu comes from skm.mendelu.cz through the content-script proxy, and
      // in demo mode there is nothing behind that proxy: `fetchViaProxy` posts
      // and waits out its full 30-second timeout. Every other IS-facing call
      // already returns early in demo (api/feedback.ts, for one); this
      // one did not, and now that the calendar carries a jídelníček card the demo
      // boot sat on a pending request for half a minute.
      // SKM's menu is MENDELU's canteens: no use to another school.
      if (get().demoMode || !currentSchool.has('canteenMenu')) return;

      // The REQUEST guard, and it belongs here rather than in the callers.
      // `!get().menu` used to gate only the loading flag, so every caller reached
      // the network. The callers are triggers; the store decides whether a
      // trigger becomes a request.
      //
      // Both halves are qualified BY LANGUAGE, because the menu is scraped per
      // language from two different SKM pages and a Czech menu is not an answer
      // to a request for the English one. Unqualified, the guard could not tell
      // "we already have it" from "we have the wrong one", so a menu fetched
      // under the previous language stuck for the life of the store — which is
      // what made the old ordering bugs permanent rather than merely wasteful.
      //
      // `menuError` is deliberately not part of it: a failed attempt should be
      // retryable.
      const lang = get().language;
      if (get().menuLanguage === lang && (get().menu || get().menuLoading)) return;

      await request(lang);
    },

    refreshMenuIfStale: refreshIfStale,
  };
};
