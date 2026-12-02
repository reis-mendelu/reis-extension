import { SCHOOL_PROFILES, isSchoolId, perSchoolBuildFeatures } from './schoolProfiles';
import type { Feature, SchoolId, SchoolProfile, SchoolTier } from './schoolProfiles';

export interface School {
  id: SchoolId;
  host: string;
  name: string;
  /** Wording only (UIS spec §1): "zatím neumíme" for a derived school, "něco se pokazilo" otherwise. */
  tier: SchoolTier;
  has(feature: Feature): boolean;
  /** The student's school address for an IS username, or '' where the format is unknown. */
  emailFor(username: string | undefined): string;
}

export function schoolFor(profile: SchoolProfile): School {
  return {
    id: profile.id,
    host: profile.host,
    name: profile.name,
    tier: profile.tier,
    has: (feature) => profile.features[feature],
    emailFor: (username) =>
      username && profile.emailDomain ? `${username}@${profile.emailDomain}` : '',
  };
}

/**
 * A per-school build (`REIS_SCHOOL=vse`, scripts/isHostSwap.ts) is that school
 * on whatever page it runs, until the spec's PR 8 removes it. Its host is
 * written as MENDELU's on purpose: the build's text swap turns this literal
 * into the build's own IS host, which for a `REIS_PROTOTYPE=1` build is still
 * is.mendelu.cz. Every other build defines `'mendelu'` here and reads the
 * school at runtime.
 */
const built: string = import.meta.env.VITE_REIS_SCHOOL ?? 'mendelu';
const pinned: SchoolProfile | null =
  isSchoolId(built) && built !== 'mendelu'
    ? {
        ...SCHOOL_PROFILES[built],
        host: 'is.mendelu.cz',
        // Its Supabase is cut off and its policy says it sends nothing.
        features: perSchoolBuildFeatures(SCHOOL_PROFILES[built]),
      }
    : null;

/**
 * True in a per-school build. It has an extension origin of its own, so its
 * database keeps the plain `reis_db` name it always had: renaming it would
 * strand the VŠE tester's notes, which IS cannot re-sync.
 */
export const builtForOneSchool = pinned !== null;

let installed: SchoolProfile = pinned ?? SCHOOL_PROFILES.mendelu;
/** Set by the first read: from then on, constants built from the school are frozen. */
let read = false;

/** The school whose IS is at `hostname`, matched exactly. Unknown is MENDELU. */
export function schoolIdForHost(hostname: string | null | undefined): SchoolId {
  const host = (hostname ?? '').toLowerCase();
  const found = Object.values(SCHOOL_PROFILES).find((p) => p.host === host);
  return found ? found.id : 'mendelu';
}

/** The iframe's `?school=` value as a school id. Anything else is MENDELU. */
export function schoolIdFromParam(value: string | null | undefined): SchoolId {
  return value && isSchoolId(value) ? value : 'mendelu';
}

/**
 * Makes `id` the school this context runs for. Each entry point does this in
 * its FIRST import (`installSchoolFromPage`, the iframe's `frame.ts`,
 * `installSchoolMendelu`), before any module builds a URL from the school:
 * `BASE_URL` and the URLs built from it are module constants.
 *
 * Throws if a different school is installed after the school was read, since
 * those constants would then disagree with `currentSchool`.
 */
export function installSchool(id: SchoolId): void {
  if (pinned || id === installed.id) return;
  if (read) {
    throw new Error(
      `reIS: installSchool('${id}') ran after the school was read as '${installed.id}'. ` +
        'Install it in the entry point before anything else is imported.'
    );
  }
  installed = SCHOOL_PROFILES[id];
}

function profile(): SchoolProfile {
  read = true;
  return installed;
}

/**
 * `?tier=derived` (or `verified`, `full`) on the dev webapp, and nothing anywhere
 * else: `import.meta.env.DEV` strips it from every shipped build, as
 * `?eduroam=` does in mobile/eduroamNative.ts. The dev webapp is MENDELU, and
 * without this the derived-school wording and Profil's whole-school send could
 * only be seen by patching this file. The tier's two uses move (the wording,
 * and Profil's whole-school row); the host, the origins and the database stay
 * MENDELU's.
 */
function devForcedTier(): SchoolTier | null {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return null;
  const v = new URLSearchParams(window.location.search).get('tier');
  return v === 'derived' || v === 'verified' || v === 'full' ? v : null;
}

/**
 * The school this context runs for: the one `installSchool` installed,
 * otherwise MENDELU. Gate a school-specific capability on
 * `currentSchool.has(feature)`, never on the id: the profile table in
 * utils/schoolProfiles.ts is the one place that says what a school has.
 */
export const currentSchool: School = {
  get id() {
    return profile().id;
  },
  get host() {
    return profile().host;
  },
  get name() {
    return profile().name;
  },
  get tier() {
    return devForcedTier() ?? profile().tier;
  },
  has: (feature) => profile().features[feature],
  emailFor: (username) => schoolFor(profile()).emailFor(username),
};

/** `https://<the school's IS host>`: what every origin check compares with, exactly. */
export const schoolOrigin = (): string => `https://${currentSchool.host}`;
