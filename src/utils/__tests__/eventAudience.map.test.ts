import { describe, it, expect } from 'vitest';
import { BUNDLED_SOCIETIES } from '../../data/societies';
import { canSee, canSeeOnMap, type Viewer } from '../eventAudience';

/**
 * RE-008 (Elijah, 8 Dec): the map is where a student discovers societies, so
 * it shows every society's events. In December 2026 nearly every upcoming
 * event was marked "for our own students", and the map, reading `canSee`,
 * showed a student their own faculty's and MENDELU's only.
 */
const cat = BUNDLED_SOCIETIES;
const af: Viewer = { facultyKey: 'af', erasmus: false, exchange: false };
const exchange: Viewer = { facultyKey: 'pef', erasmus: true, exchange: true };
const ev = (societyId: string, subscribersOnly?: boolean) => ({ societyId, subscribersOnly });

describe('canSeeOnMap', () => {
  it.each(['au_frrms', 'ldf', 'zf', 'supef', 'usaf', 'esn'])(
    "shows %s's events to an AF student, public or for its own students",
    (id) => {
      expect(canSeeOnMap(ev(id, true), cat, af)).toBe(true);
      expect(canSeeOnMap(ev(id, false), cat, af)).toBe(true);
    }
  );

  it('the calendar keeps its faculty rule meanwhile', () => {
    expect(canSee(ev('au_frrms', true), cat, af)).toBe(false);
  });

  it('a partner still reaches its audience only: EY targets PEF', () => {
    expect(canSeeOnMap(ev('ey', true), cat, af)).toBe(false);
    expect(canSeeOnMap(ev('ey', true), cat, { ...af, facultyKey: 'pef' })).toBe(true);
  });

  it('an exchange student still sees ESN and reIS only (decision 2026-10-29)', () => {
    expect(canSeeOnMap(ev('esn', true), cat, exchange)).toBe(true);
    expect(canSeeOnMap(ev('reis'), cat, exchange)).toBe(true);
    expect(canSeeOnMap(ev('au_frrms'), cat, exchange)).toBe(false);
  });

  it("a restricted event of a society we cannot name stays hidden; reIS's own rows show", () => {
    expect(canSeeOnMap(ev('nobody', true), cat, af)).toBe(false);
    expect(canSeeOnMap(ev('nobody', false), cat, af)).toBe(true);
    expect(canSeeOnMap(ev('admin', true), cat, af)).toBe(true);
  });
});
