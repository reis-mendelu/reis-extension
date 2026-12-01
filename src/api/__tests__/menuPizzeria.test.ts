import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePizzeria, sentenceCase } from '../menuPizzeria';

/**
 * The "Pizzerie" tab of SKM's jídelní lístek, a real capture (2026-11-25) of
 * `<div id="pizzerie">` in both languages. Public menu, no people. The tab has
 * no dates: it is the standing offer, so the parser returns one menu, not days.
 */
const page = (lang: 'cz' | 'en') =>
  new DOMParser().parseFromString(
    `<html><body>${readFileSync(resolve(__dirname, `fixtures/skm-pizzerie.${lang}.html`), 'utf8')}</body></html>`,
    'text/html'
  );

describe('parsePizzeria — the Czech page', () => {
  const pizzeria = parsePizzeria(page('cz'))!;

  it('reads the address', () => {
    expect(pizzeria.address).toBe('Zemědělská 1, Brno');
  });

  it("reads no opening hours: SKM's page had them wrong against the door", () => {
    expect(pizzeria).not.toHaveProperty('hours');
  });

  it('lists every pizza with the STUDENT price (the "St." column)', () => {
    expect(pizzeria.pizzas).toHaveLength(24);
    expect(pizzeria.pizzas[0]).toEqual({ name: '01. Pizza pollo', price: 86 });
    expect(pizzeria.pizzas[1]).toEqual({ name: '02. Pizza americana', price: 80 });
    expect(pizzeria.pizzas.at(-1)).toEqual({ name: '25. BZL šunková', price: 92 });
  });

  it('drops the allergen numbers and collapses the double spaces', () => {
    for (const p of pizzeria.pizzas) {
      expect(p.name).not.toMatch(/\(\d/);
      expect(p.name).not.toMatch(/\s{2,}/);
    }
  });
});

describe('parsePizzeria — the English page', () => {
  const pizzeria = parsePizzeria(page('en'))!;

  it('reads the address, whatever the language', () => {
    expect(pizzeria.address).toBe('Zemědělská 1, Brno');
  });

  it('finds the student price by its header, whatever the language', () => {
    expect(pizzeria.pizzas[0]).toEqual({ name: '14. BZL pollo', price: 99 });
    expect(pizzeria.pizzas.find((p) => p.name === 'Pizza pollo')?.price).toBe(86);
  });
});

describe('sentenceCase — SKM prints the pizzas in capitals', () => {
  it('turns capitals into sentence case, past the list number', () => {
    expect(sentenceCase('04. PIZZA ČTYŘI DRUHY SÝRŮ')).toBe('04. Pizza čtyři druhy sýrů');
    expect(sentenceCase('PIZZA WITH HAM')).toBe('Pizza with ham');
  });

  it('keeps the BZL abbreviation', () => {
    expect(sentenceCase('18. BZL HAWAI')).toBe('18. BZL hawai');
  });

  it('leaves a name that already has lowercase as SKM wrote it', () => {
    expect(sentenceCase('Pizza Mendel')).toBe('Pizza Mendel');
  });

  it('no pizza in either real page is all capitals any more', () => {
    for (const lang of ['cz', 'en'] as const) {
      for (const p of parsePizzeria(page(lang))!.pizzas) {
        expect(p.name).not.toBe(p.name.toLocaleUpperCase('cs'));
      }
    }
  });
});

describe('parsePizzeria — a page without the tab', () => {
  it('is no pizzeria rather than an empty one', () => {
    const doc = new DOMParser().parseFromString(
      '<html><body><div id="vydejna-x"></div></body></html>',
      'text/html'
    );
    expect(parsePizzeria(doc)).toBeNull();
  });

  it('is no pizzeria when the tab lists no pizza', () => {
    const doc = new DOMParser().parseFromString(
      '<div id="pizzerie"><table class="jidelnicek"></table></div>',
      'text/html'
    );
    expect(parsePizzeria(doc)).toBeNull();
  });
});
