import type { AppSlice } from '../types';
import type { SupportProduct } from '../../mobile/purchases';
import type { SupportRow } from '../../utils/supportAppeal';

/**
 * Podpořit reIS on the phone and iPad (spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md). The extension
 * never fills it (guard: supportIsPhoneOnly.test.ts).
 *
 * `supportProducts` is the switch: empty, and the Profil chip does not render
 * (the store returns none until the products exist in the consoles).
 * `supporterUntil` is when the badge ends, an ISO instant; it is read from and
 * written to the device by mobile/support.ts and never leaves it.
 *
 * `supportRow` is the Novinky row open now (launch, appeal or expiry; step 2,
 * mobile/supportAppeal.ts), shown only while utils/supportAppeal's
 * `supportRowShows` agrees. `supportRowSeenId` is the row Novinky was opened
 * with, which the bell no longer counts.
 */
export interface SupportSlice {
  supportProducts: SupportProduct[];
  supporterUntil: string | null;
  setSupportProducts: (products: SupportProduct[]) => void;
  setSupporterUntil: (end: string | null) => void;
  supportRow: SupportRow | null;
  supportRowSeenId: string | null;
  setSupportRow: (row: SupportRow | null, seenId: string | null) => void;
}

export const createSupportSlice: AppSlice<SupportSlice> = (set) => ({
  supportProducts: [],
  supporterUntil: null,
  setSupportProducts: (supportProducts) => set({ supportProducts }),
  setSupporterUntil: (supporterUntil) => set({ supporterUntil }),
  supportRow: null,
  supportRowSeenId: null,
  setSupportRow: (supportRow, supportRowSeenId) => set({ supportRow, supportRowSeenId }),
});
