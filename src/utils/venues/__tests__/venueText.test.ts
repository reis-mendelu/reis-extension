import { describe, expect, it } from 'vitest';
import { formatPrice, priceRange } from '../venueText';

describe('formatPrice', () => {
  it('writes a number and a range in crowns', () => {
    expect(formatPrice(89)).toBe('89 Kč');
    expect(formatPrice('45/55')).toBe('45 / 55 Kč');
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
