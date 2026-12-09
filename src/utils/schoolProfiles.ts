/**
 * The schools reIS runs at, all on the same UIS (IS4U) software, and what each
 * one has: the twelve hosts of the 2026-12-01 spec. Plain data with no imports
 * and no `import.meta`: it is in the content script's graph, and the build
 * script (scripts/isHostSwap.ts, run in Node) reads the same table the app
 * does. The app asks `currentSchool` (utils/school.ts), never this table.
 *
 * A feature is named for the capability, not for the school that has it, so a
 * third school that differs from VŠE is one more row, not a new kind of check.
 * MENDELU has every feature. VŠE and ČZU are prototype builds and today have
 * the same set: what is not general UIS (audits: research/czu-dump,
 * research/vse-dump). Why each is MENDELU's own:
 * - campusMap (the map, room-to-map buttons), erasmus: MENDELU data;
 * - canteenMenu: skm.mendelu.cz, which the build does not swap;
 * - successRates, similarSubjects: reis-data, scraped from MENDELU only;
 * - internships: bundled MENDELU partners, which match any faculty called "PEF";
 * - facultySearchScope: the workplace ids are MENDELU's;
 * - bulletin (Vývěska), teamsOutlook: not general enough to keep (Dominik, 2026-11-13);
 * - novinky, partners, adminConsole, impersonation: Supabase rows that are
 *   MENDELU's content (spec 2026-12-01, Q9);
 * - eduroam (MENDELU's RADIUS server), welcome (its eduroam set-up),
 *   studyDocuments, practiceTests, registration (Registrace předmětů, built
 *   and tested on MENDELU's registrace.pl only): MENDELU only;
 * - storeRating ("Ohodnotit reIS"): the store listings are MENDELU's reIS;
 * - guides (Nápověda): reisapp.cz's guides describe MENDELU's IS, eduroam
 *   and ISIC;
 *
 * Two features are every school's: `reports` and `usageCounts` (the daily
 * install count and the feature counters), labelled with the school and, outside
 * MENDELU, nothing else derived from the student (spec 2026-12-01, Q9).
 * Per-school counts are what reIS shows partners. The per-school build
 * (`REIS_SCHOOL=vse`, until the spec's PR 8) keeps both off: see
 * `perSchoolBuildFeatures`.
 */
export const ALL_FEATURES = [
  'campusMap',
  'erasmus',
  'canteenMenu',
  'successRates',
  'similarSubjects',
  'internships',
  'facultySearchScope',
  'bulletin',
  'teamsOutlook',
  'novinky',
  'reports',
  'partners',
  'adminConsole',
  'impersonation',
  'eduroam',
  'welcome',
  'studyDocuments',
  'practiceTests',
  'storeRating',
  'guides',
  'usageCounts',
  'registration',
] as const;

export type Feature = (typeof ALL_FEATURES)[number];

/**
 * On at every school of the one listing (spec 2026-12-01, Q9): what reIS counts
 * per school, the number partners are shown.
 */
export const COUNTED_AT_EVERY_SCHOOL: readonly Feature[] = ['reports', 'usageCounts'];

export type SchoolId =
  | 'mendelu'
  | 'vse'
  | 'czu'
  | 'peuni'
  | 'vskk'
  | 'savs'
  | 'vso'
  | 'stuba'
  | 'uniag'
  | 'tuzvo'
  | 'paneurouni'
  | 'vssvalzbety';

/**
 * How much reIS knows a school's IS. `full`: MENDELU, everything. `verified`:
 * a real dump from one of its students passes the replay tests. `derived`: it
 * runs the shared UIS logic as is. The tier changes nothing that is fetched or
 * shown, only wording and which replay tests CI runs (spec 2026-12-01, Q4).
 */
export type SchoolTier = 'full' | 'verified' | 'derived';

/**
 * A school with its own store listing. The manifest name and description come
 * from here (scripts/isHostSwap.ts); a school without one is a prototype build.
 * MENDELU has none: its listing is the manifest literal in wxt.config.ts.
 */
export interface SchoolListing {
  /** Manifest and store name. Users search for it, so it barely ever changes. */
  name: string;
  /** Manifest description, at most 132 characters (the Chrome Web Store's limit). */
  description: string;
  /** The policy text, in this repo. */
  privacyPolicyDoc: string;
  /** Where it is published, pasted into the store's privacy form. */
  privacyPolicyUrl: string;
}

/**
 * docs/privacy-policy-vse.md, published as a gist like MENDELU's policy
 * (2026-11-17). Edit both together. `npm run zip:vse` and the ship job refuse
 * a store zip if this ever goes back to a placeholder.
 */
export const VSE_PRIVACY_POLICY_URL =
  'https://gist.github.com/ElijaahInverted/d9d8e5cc17b7ce3f724831d8189ffe15';

export interface SchoolProfile {
  id: SchoolId;
  /** The IS host every `is.mendelu.cz` in the bundle and manifest becomes. */
  host: string;
  name: string;
  tier: SchoolTier;
  features: Readonly<Record<Feature, boolean>>;
  /**
   * The domain of a student's school address, `<IS username>@<domain>`. Null
   * where nobody has confirmed the format: the profile then shows no address
   * rather than a guessed one.
   */
  emailDomain: string | null;
  listing: SchoolListing | null;
}

const everything = Object.fromEntries(ALL_FEATURES.map((f) => [f, true])) as Record<
  Feature,
  boolean
>;

/** General UIS only: every MENDELU-only feature off, the counted ones on. */
const generalUis = Object.fromEntries(
  ALL_FEATURES.map((f) => [f, COUNTED_AT_EVERY_SCHOOL.includes(f)])
) as Record<Feature, boolean>;

/**
 * Another UIS school with no dump yet: general UIS, no listing, no confirmed
 * address format. Its id is the school's own label in its IS host.
 */
function derived(id: SchoolId, host: string, name: string): SchoolProfile {
  return {
    id,
    host,
    name,
    tier: 'derived',
    features: generalUis,
    emailDomain: null,
    listing: null,
  };
}

export const SCHOOL_PROFILES: Readonly<Record<SchoolId, SchoolProfile>> = {
  mendelu: {
    id: 'mendelu',
    host: 'is.mendelu.cz',
    name: 'MENDELU',
    tier: 'full',
    features: everything,
    emailDomain: 'mendelu.cz',
    listing: null,
  },
  vse: {
    id: 'vse',
    host: 'insis.vse.cz',
    name: 'VŠE',
    // Derived until a current dump passes replay (parser fixes #683–#687 are in).
    tier: 'derived',
    features: generalUis,
    // Not confirmed by a VŠE student yet (no VŠE account on the team).
    emailDomain: null,
    listing: {
      // No "neoficiální" in the name (Dominik, 2026-11-17); the description says it.
      name: 'reIS pro VŠE',
      description:
        'Přehlednější InSIS: rozvrh, zkoušky, předměty a soubory na jednom místě. Neoficiální studentský projekt, s VŠE nesouvisí.',
      privacyPolicyDoc: 'docs/privacy-policy-vse.md',
      privacyPolicyUrl: VSE_PRIVACY_POLICY_URL,
    },
  },
  czu: {
    id: 'czu',
    host: 'is.czu.cz',
    name: 'ČZU',
    // Derived until a current dump passes replay (the October dump had no exams).
    tier: 'derived',
    features: generalUis,
    emailDomain: null,
    listing: null,
  },
  peuni: derived('peuni', 'is.peuni.cz', 'Panevropská univerzita'),
  vskk: derived('vskk', 'is.vskk.cz', 'VŠ kreativní komunikace'),
  savs: derived('savs', 'is.savs.cz', 'ŠKODA AUTO VŠ'),
  vso: derived('vso', 'is.vso-praha.eu', 'VŠ obchodní v Praze'),
  stuba: derived('stuba', 'is.stuba.sk', 'STU Bratislava'),
  uniag: derived('uniag', 'is.uniag.sk', 'SPU Nitra'),
  tuzvo: derived('tuzvo', 'is.tuzvo.sk', 'TU Zvolen'),
  paneurouni: derived('paneurouni', 'is.paneurouni.com', 'Paneurópska VŠ'),
  vssvalzbety: derived('vssvalzbety', 'uis.vssvalzbety.sk', 'VŠZaSP sv. Alžbety'),
};

export const isSchoolId = (value: string): value is SchoolId =>
  Object.prototype.hasOwnProperty.call(SCHOOL_PROFILES, value);

/**
 * A per-school build's features (`REIS_SCHOOL=vse`, scripts/isHostSwap.ts):
 * the profile's, without the counted ones. That build's Supabase host is cut
 * off and docs/privacy-policy-vse.md promises it sends reIS nothing, so it
 * offers no report form and attempts no count. utils/school.ts pins it with
 * this until the spec's PR 8 removes the build.
 */
export function perSchoolBuildFeatures(profile: SchoolProfile): Readonly<Record<Feature, boolean>> {
  return Object.fromEntries(
    ALL_FEATURES.map((f) => [f, profile.features[f] && !COUNTED_AT_EVERY_SCHOOL.includes(f)])
  ) as Record<Feature, boolean>;
}
