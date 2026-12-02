import type { AppSlice } from '../types';
import type { SupportProduct } from '../../mobile/purchases';

/**
 * Podpořit reIS on the phone and iPad (spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md). The extension
 * never fills it (guard: supportIsPhoneOnly.test.ts).
 *
 * `supportProducts` is the switch: empty, and the Profil chip does not render
 * (the store returns none until the products exist in the consoles).
 * `supporterUntil` is when the badge ends, an ISO instant; it is read from and
 * written to the device by mobile/support.ts and never leaves it.
 */
export interface SupportSlice {
  supportProducts: SupportProduct[];
  supporterUntil: string | null;
  setSupportProducts: (products: SupportProduct[]) => void;
  setSupporterUntil: (end: string | null) => void;
}

export const createSupportSlice: AppSlice<SupportSlice> = (set) => ({
  supportProducts: [],
  supporterUntil: null,
  setSupportProducts: (supportProducts) => set({ supportProducts }),
  setSupporterUntil: (supporterUntil) => set({ supporterUntil }),
});
