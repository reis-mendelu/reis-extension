import type { OutletMenu, PizzeriaMenu } from '../types/menuTypes';
import type { Language } from '../store/types';

/** The pizzeria's key in the hours maps: its Jídelníček tab label (menuTabs `PIZZA_TAB`). */
export const PIZZA_HOURS_KEY = 'Pizza';

/**
 * The places whose hours a reIS admin can set, in the order the console lists
 * them: each Jídelníček tab label. A canteen reIS does not show has none.
 */
export const MENZA_HOURS_KEYS = ['X', 'JAK', 'KA', PIZZA_HOURS_KEY] as const;

/** Hours a reIS admin typed (`menza_hours`), per language; the English lines may be empty. */
export interface MenzaHoursOverride {
  cz: string[];
  en: string[];
}

export type MenzaHoursOverrides = Record<string, MenzaHoursOverride>;

/** What SKM's page says, per tab label. */
export type ScrapedHours = Record<string, string[]>;

/** The hours SKM's page gives, by tab label, before any override is applied. */
export function scrapedHoursOf(
  outlets: OutletMenu[] | null,
  pizzeria: PizzeriaMenu | null
): ScrapedHours {
  const out: ScrapedHours = {};
  for (const o of outlets ?? []) out[o.outlet] = o.hours ?? [];
  if (pizzeria) out[PIZZA_HOURS_KEY] = pizzeria.hours;
  return out;
}

/** The lines to show: the admin's for this language (Czech when no English), else SKM's. */
function hoursFor(
  key: string,
  scraped: ScrapedHours,
  overrides: MenzaHoursOverrides,
  lang: Language
): string[] {
  const o = overrides[key];
  if (!o) return scraped[key] ?? [];
  return lang === 'en' && o.en.length > 0 ? o.en : o.cz;
}

/**
 * The menu with each outlet's and the pizzeria's hours replaced by an admin's,
 * where there is one. SKM's own hours are read from `scraped`, never from the
 * outlet: the outlet may already carry an earlier override, and clearing it has
 * to give SKM's back.
 */
export function applyHoursOverrides(
  outlets: OutletMenu[] | null,
  pizzeria: PizzeriaMenu | null,
  scraped: ScrapedHours,
  overrides: MenzaHoursOverrides,
  lang: Language
): { outlets: OutletMenu[] | null; pizzeria: PizzeriaMenu | null } {
  return {
    outlets:
      outlets?.map((o) =>
        // Nothing to replace and nothing SKM gave: leave the outlet as it is.
        !overrides[o.outlet] && o.hours === undefined
          ? o
          : { ...o, hours: hoursFor(o.outlet, scraped, overrides, lang) }
      ) ?? null,
    pizzeria: pizzeria
      ? { ...pizzeria, hours: hoursFor(PIZZA_HOURS_KEY, scraped, overrides, lang) }
      : null,
  };
}

/** What the console's text box holds, as the lines the Jídelníček shows. */
export function splitHoursLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

const DAY = 'Po|Út|St|Čt|Pá|So|Ne|Mon|Tue|Wed|Thu|Fri|Sat|Sun';
const ENGLISH_DAYS: Record<string, string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

/**
 * One line of opening hours written the way every canteen's should read, and
 * S-klub's card already does: "Po–Čt 11:00–15:00". SKM writes the same thing
 * three ways ("11:00 - 15:00" on X, "11:00-14:00" on JAK and KA, "11:00 to
 * 15:00" in English), so the tabs looked inconsistent. Only the day ranges, the
 * time ranges and the English day names are touched; any other words ("výdej
 * pizzy", "closed") stay as SKM or the admin wrote them.
 */
export function formatHoursLine(line: string): string {
  return line
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi, (d) => {
      return ENGLISH_DAYS[d.toLowerCase()] ?? d;
    })
    .replace(new RegExp(`(?<!\\p{L})(${DAY})\\s*[-–—]\\s*(${DAY})(?!\\p{L})`, 'gu'), '$1–$2')
    .replace(
      /(?:(?<!\p{L})(?:od|from)\s+)?(?<![\d:])0?(\d{1,2}:\d{2})\s*(?:[-–—]|(?<!\p{L})(?:to|do)(?!\p{L}))\s*0?(\d{1,2}:\d{2})(?!\d)/gu,
      '$1–$2'
    );
}
