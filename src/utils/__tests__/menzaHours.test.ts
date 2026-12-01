import { describe, expect, it } from 'vitest';
import {
  applyHoursOverrides,
  formatHoursLine,
  scrapedHoursOf,
  splitHoursLines,
} from '../menzaHours';
import type { OutletMenu, PizzeriaMenu } from '../../types/menuTypes';

const outlets: OutletMenu[] = [
  { outlet: 'X', hours: ['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30'], days: [] },
  { outlet: 'KA', hours: ['Po-Čt 11:30-14:00'], days: [] },
  { outlet: 'JAK', days: [] },
];
const pizzeria: PizzeriaMenu = {
  address: 'Zemědělská 1, Brno',
  hours: ['Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30'],
  pizzas: [],
};

describe('scrapedHoursOf', () => {
  it('lists each outlet and the pizzeria by its tab label, none for a menu that has no hours', () => {
    expect(scrapedHoursOf(outlets, pizzeria)).toEqual({
      X: ['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30'],
      KA: ['Po-Čt 11:30-14:00'],
      JAK: [],
      Pizza: ['Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30'],
    });
  });

  it('copes with no menu at all', () => {
    expect(scrapedHoursOf(null, null)).toEqual({});
  });
});

describe('applyHoursOverrides', () => {
  const scraped = scrapedHoursOf(outlets, pizzeria);

  it('leaves SKM’s hours alone when nothing was overridden', () => {
    const r = applyHoursOverrides(outlets, pizzeria, scraped, {}, 'cz');
    expect(r.outlets![0]!.hours).toEqual(['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30']);
    expect(r.pizzeria!.hours).toEqual(['Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30']);
  });

  it('replaces the whole set of lines for the outlet that has an override, and only that one', () => {
    const r = applyHoursOverrides(
      outlets,
      pizzeria,
      scraped,
      { Pizza: { cz: ['Po-Čt 8:00 - 15:00 výdej 10:00 - 14:20'], en: [] } },
      'cz'
    );
    expect(r.pizzeria!.hours).toEqual(['Po-Čt 8:00 - 15:00 výdej 10:00 - 14:20']);
    expect(r.outlets![0]!.hours).toEqual(['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30']);
  });

  it('shows the English lines to an English menu, and the Czech ones when there are none', () => {
    const overrides = {
      X: { cz: ['Po-Čt 11:00 - 15:30'], en: ['Mon-Thu 11:00 - 15:30'] },
      KA: { cz: ['Po-Čt 11:30-14:30'], en: [] },
    };
    const en = applyHoursOverrides(outlets, pizzeria, scraped, overrides, 'en');
    expect(en.outlets![0]!.hours).toEqual(['Mon-Thu 11:00 - 15:30']);
    expect(en.outlets![1]!.hours).toEqual(['Po-Čt 11:30-14:30']);
  });

  it('takes SKM’s hours from the scraped map, not the outlet, so a second override replaces the first', () => {
    const first = applyHoursOverrides(
      outlets,
      pizzeria,
      scraped,
      { X: { cz: ['první'], en: [] } },
      'cz'
    );
    const cleared = applyHoursOverrides(first.outlets, first.pizzeria, scraped, {}, 'cz');
    expect(cleared.outlets![0]!.hours).toEqual(['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30']);
  });

  it('passes a missing menu and a missing pizzeria through', () => {
    expect(applyHoursOverrides(null, null, {}, {}, 'cz')).toEqual({
      outlets: null,
      pizzeria: null,
    });
  });
});

describe('splitHoursLines', () => {
  it('turns what the admin typed into trimmed non-empty lines', () => {
    expect(splitHoursLines('  Po-Čt 8:00 - 15:00 \n\n Pá 8:00 - 13:30\n')).toEqual([
      'Po-Čt 8:00 - 15:00',
      'Pá 8:00 - 13:30',
    ]);
  });
});

/**
 * SKM words each canteen's hours its own way ("11:00 - 15:00" for X,
 * "11:00-14:00" for JAK and KA, "11:00 to 15:00" in English), so the same
 * hours looked different from tab to tab. Every line is shown the way S-klub's
 * card writes them: "Po–Čt 11:00–15:00".
 */
describe('formatHoursLine', () => {
  it.each([
    ['Po-Čt 11:00 - 15:00', 'Po–Čt 11:00–15:00'],
    ['Pá 11:00-13:30', 'Pá 11:00–13:30'],
    ['Po-Čt  11:30-14:00', 'Po–Čt 11:30–14:00'],
    ['Po-Pá od 11:00 do 13:00', 'Po–Pá 11:00–13:00'],
    ['Mon-Thu 11:00 to 15:00', 'Mon–Thu 11:00–15:00'],
    ['Friday 11:00 to 13:30', 'Fri 11:00–13:30'],
    ['Po - Čt 08:00 – 15:00', 'Po–Čt 8:00–15:00'],
  ])('%s → %s', (raw, shown) => {
    expect(formatHoursLine(raw)).toBe(shown);
  });

  it('keeps what it does not know, and writes both ranges of the pizzeria the same way', () => {
    expect(formatHoursLine('Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30')).toBe(
      'Po–Čt 8:00–15:00 výdej pizzy 10:30–14:30'
    );
    expect(formatHoursLine('Po–Čt 8:00–15:00 (výdej pizzy 10:00–14:20)')).toBe(
      'Po–Čt 8:00–15:00 (výdej pizzy 10:00–14:20)'
    );
    expect(formatHoursLine('výdej na recepci')).toBe('výdej na recepci');
    expect(formatHoursLine('Saturday closed')).toBe('Sat closed');
  });
});
