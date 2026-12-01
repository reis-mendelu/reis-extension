import { describe, expect, it } from 'vitest';
import {
  ALL_FEATURES,
  COUNTED_AT_EVERY_SCHOOL,
  SCHOOL_PROFILES,
  perSchoolBuildFeatures,
} from '../../utils/schoolProfiles';

/**
 * Spec 2026-12-01, Q9: the daily install count and reports run at every UIS
 * school in the one listing, because per-school counts are the number reIS
 * shows partners. The rest of MENDELU's own features stay MENDELU's
 * (schoolProfileHidesMendeluOnly.test.ts).
 *
 * The per-school build (`REIS_SCHOOL=vse`, until the spec's PR 8 removes it)
 * is the exception: its Supabase host is cut off (scripts/isHostSwap.ts) and
 * docs/privacy-policy-vse.md promises it sends reIS nothing, so there both stay
 * off (utils/school.ts pins it through `perSchoolBuildFeatures`).
 */
describe('every UIS school counts', () => {
  it('the counted features are the daily count and reports', () => {
    expect([...COUNTED_AT_EVERY_SCHOOL].sort()).toEqual(['reports', 'usageCounts']);
  });

  it.each(Object.values(SCHOOL_PROFILES).map((p) => [p.id, p] as const))(
    '%s sends the daily count and reports',
    (_id, profile) => {
      for (const f of COUNTED_AT_EVERY_SCHOOL) expect(profile.features[f], f).toBe(true);
    }
  );

  it.each(Object.values(SCHOOL_PROFILES).map((p) => [p.id, p] as const))(
    "%s's per-school build sends neither",
    (_id, profile) => {
      const features = perSchoolBuildFeatures(profile);
      for (const f of COUNTED_AT_EVERY_SCHOOL) expect(features[f], f).toBe(false);
      // Everything else is the profile's own.
      for (const f of ALL_FEATURES.filter((x) => !COUNTED_AT_EVERY_SCHOOL.includes(x))) {
        expect(features[f], f).toBe(profile.features[f]);
      }
    }
  );
});
