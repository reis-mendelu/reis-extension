import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseOutletHours } from '../skmBoard';

/**
 * The opening hours of each canteen, read from its own notice board on SKM's
 * jídelní lístek: a real capture (2026-12-01) of the outlets' containers, in
 * both languages, reduced to their first board. Public text, no people.
 *
 * The page words the hours freely (SKM prints "Provozní doba:" for X, "Výdejní
 * doba:" for JAK, "Výdejní doba obědů:" for KA), so the lines are kept as
 * written and only the label and trailing punctuation are dropped.
 */
const page = (lang: 'cz' | 'en') =>
  new DOMParser().parseFromString(
    `<html><body>${readFileSync(resolve(__dirname, `fixtures/skm-outlet-boards.${lang}.html`), 'utf8')}</body></html>`,
    'text/html'
  );

const hoursOf = (lang: 'cz' | 'en', id: string) =>
  parseOutletHours(page(lang).getElementById(id) as Element);

describe('parseOutletHours — the Czech page', () => {
  it('reads X from its own board', () => {
    expect(hoursOf('cz', 'vydejna-x')).toEqual(['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30']);
  });

  it('reads JAK from its own board', () => {
    expect(hoursOf('cz', 'menza-jak')).toEqual(['Po-Čt 11:00-14:00', 'Pá 11:00-13:30']);
  });

  it('reads KA from its own board', () => {
    expect(hoursOf('cz', 'vydejna-ka')).toEqual(['Po-Čt 11:30-14:00', 'Pá 11:30-13:30']);
  });

  it('stops at the ordering-system paragraph instead of listing its links as hours', () => {
    expect(hoursOf('cz', 'vydejna-o')).toEqual(['Po-Čt 11:00-14:00', 'Pá 11:00-13:30']);
  });

  it('keeps the pizzeria as the pizzeria parser has always read it', () => {
    expect(hoursOf('cz', 'pizzerie')).toEqual([
      'Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30',
      'Pá 8:00 - 13:00 výdej pizzy 10:30 - 13:00',
    ]);
  });
});

describe('parseOutletHours — the English page', () => {
  it('drops the "Opening hours:" label and the trailing commas and full stops', () => {
    expect(hoursOf('en', 'vydejna-x')).toEqual(['Mon-Thu 11:00 to 15:00', 'Friday 11:00 to 13:30']);
    expect(hoursOf('en', 'canteen-jak')).toEqual([
      'Mon-Thu 11:00 to 15:00',
      'Friday 11:00 to 13:30',
    ]);
    expect(hoursOf('en', 'vydejna-ka')).toEqual([
      'Mon-Thu 11:30 to 14:00',
      'Friday 11:30 to 13:00',
    ]);
  });
});

describe('parseOutletHours — a missing board', () => {
  it('is no hours rather than a failure', () => {
    const doc = new DOMParser().parseFromString('<div id="x"><p>no board</p></div>', 'text/html');
    expect(parseOutletHours(doc.getElementById('x') as Element)).toEqual([]);
  });
});
