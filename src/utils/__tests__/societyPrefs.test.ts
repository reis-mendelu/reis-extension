import { describe, it, expect } from 'vitest';
import { BUNDLED_SOCIETIES } from '../../data/societies';
import type { Viewer } from '../eventAudience';
import {
  societyPrefFor,
  societyStateOf,
  inCalendar,
  inNovinky,
  settingsSocieties,
  nextPrefs,
} from '../societyPrefs';

/**
 * RE-008 + RE-010 (Elijah 8 Dec, Dominik 9 Dec): the calendar and Novinky show
 * "my societies": the student's own (faculty, ESN for Erasmus) unless they
 * hid one, plus any they added from an event's ⋯. The map shows every society
 * and reads none of this.
 */
const cat = BUNDLED_SOCIETIES;
const af: Viewer = { facultyKey: 'af', erasmus: false, exchange: false };
const erasmus: Viewer = { ...af, erasmus: true };
const ev = (societyId: string, subscribersOnly = false) => ({ societyId, subscribersOnly });

describe('societyPrefFor', () => {
  it("the student's own faculty society is on, public or for its own students", () => {
    expect(societyPrefFor(ev('usaf'), cat, af, {})).toBe('all');
    expect(societyPrefFor(ev('usaf', true), cat, af, {})).toBe('all');
  });

  it("another faculty's society is off until the student adds it", () => {
    expect(societyPrefFor(ev('au_frrms'), cat, af, {})).toBe('hidden');
    expect(societyPrefFor(ev('au_frrms', true), cat, af, { au_frrms: 'all' })).toBe('all');
    expect(societyPrefFor(ev('au_frrms', true), cat, af, { au_frrms: 'calendar' })).toBe(
      'calendar'
    );
  });

  it('ESN is mine when I am an Erasmus student, even its public events otherwise not', () => {
    expect(societyPrefFor(ev('esn', true), cat, erasmus, {})).toBe('all');
    expect(societyPrefFor(ev('esn'), cat, af, {})).toBe('hidden');
    expect(societyPrefFor(ev('esn'), cat, af, { esn: 'all' })).toBe('all');
  });

  it('a hidden own society is hidden; "Jen kalendář" keeps it out of Novinky only', () => {
    expect(societyPrefFor(ev('usaf'), cat, af, { usaf: 'hidden' })).toBe('hidden');
    const p = societyPrefFor(ev('usaf'), cat, af, { usaf: 'calendar' });
    expect([inCalendar(p), inNovinky(p)]).toEqual([true, false]);
  });

  it("partners and reIS's own rows take no choice", () => {
    expect(societyPrefFor(ev('ey', true), cat, af, { ey: 'all' })).toBe('hidden');
    expect(
      societyPrefFor(ev('ey', true), cat, { ...af, facultyKey: 'pef' }, { ey: 'hidden' })
    ).toBe('all');
    expect(societyPrefFor(ev('reis'), cat, af, { reis: 'hidden' })).toBe('all');
    expect(societyStateOf('ey', cat, af, {})).toBeNull();
    expect(societyStateOf('reis', cat, af, {})).toBeNull();
    const withSchool = { ...cat, mendelu: { ...cat.reis!, id: 'mendelu', name: 'MENDELU' } };
    expect(societyStateOf('mendelu', withSchool, af, {})).toBeNull();
    expect(settingsSocieties(withSchool, af, {}).map((r) => r.society.id)).not.toContain('mendelu');
  });

  it('an exchange student keeps ESN and reIS only unless they add a society', () => {
    const x: Viewer = { facultyKey: 'pef', erasmus: true, exchange: true };
    expect(societyPrefFor(ev('esn', true), cat, x, {})).toBe('all');
    expect(societyPrefFor(ev('supef'), cat, x, {})).toBe('hidden');
    expect(societyPrefFor(ev('supef'), cat, x, { supef: 'all' })).toBe('all');
  });

  it('a restricted event of a society nobody can name stays hidden', () => {
    expect(societyPrefFor(ev('nobody', true), cat, af, {})).toBe('hidden');
  });
});

describe('nextPrefs keeps only what differs from the default', () => {
  it('setting an own society back to Vše, or an added one to Skryto, forgets it', () => {
    expect(nextPrefs({ usaf: 'hidden' }, 'usaf', 'all', cat, af)).toEqual({});
    expect(nextPrefs({ au_frrms: 'all' }, 'au_frrms', 'hidden', cat, af)).toEqual({});
    expect(nextPrefs({}, 'au_frrms', 'calendar', cat, af)).toEqual({ au_frrms: 'calendar' });
  });
});

describe('settingsSocieties', () => {
  it('lists my societies and those I hid, never one I never chose, a partner or reIS', () => {
    const rows = settingsSocieties(cat, af, { au_frrms: 'calendar' });
    expect(rows.map((r) => [r.society.id, r.state])).toEqual([
      ['au_frrms', 'calendar'],
      ['usaf', 'all'],
    ]);
    const asleep = { ...cat, usaf: { ...cat.usaf!, isActive: false } };
    expect(settingsSocieties(asleep, af, {})).toEqual([]);
    const hid = settingsSocieties(cat, af, { usaf: 'hidden' });
    expect(hid.map((r) => [r.society.id, r.state])).toEqual([['usaf', 'hidden']]);
  });
});
