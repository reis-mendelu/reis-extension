import type { SupportProduct } from '../../../mobile/purchases';

/** "99 Kč" from the store's amount; the store's own text when it is not whole. */
export function priceLabel(p: SupportProduct, language: string): string {
  if (!Number.isInteger(p.price)) return p.priceString;
  try {
    return new Intl.NumberFormat(language === 'cz' ? 'cs-CZ' : 'en-GB', {
      style: 'currency',
      currency: p.currencyCode,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(p.price);
  } catch {
    return p.priceString;
  }
}
