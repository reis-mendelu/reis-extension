import { describe, expect, it } from 'vitest';
import { formatPrice, priceRange } from '../venueText';

describe('formatPrice', () => {
  it('writes a number and a range in crowns', () => {
    expect(formatPrice(89)).toBe('89 Kč');
    expect(formatPrice('45/55')).toBe('45 / 55 Kč');
  });

  it('groups thousands with a non-breaking space, so a rental price reads at a glance', () => {
    expect(formatPrice(999)).toBe('999 Kč');
    expect(formatPrice(5000)).toBe('5\u00a0000 Kč');
    expect(formatPrice(20000)).toBe('20\u00a0000 Kč');
    expect(
      priceRange([
        { name: 'a', price: 1000 },
        { name: 'b', price: 20000 },
      ])
    ).toBe('1\u00a0000–20\u00a0000 Kč');
  });

  it('writes a price that is not known yet as it is, not as "– Kč"', () => {
    expect(formatPrice('–')).toBe('–');
  });
});

describe('priceRange', () => {
  it('has none for a category whose prices are not known yet', () => {
    expect(priceRange([{ name: 'Espresso', price: '–' }])).toBe('');
  });
});
