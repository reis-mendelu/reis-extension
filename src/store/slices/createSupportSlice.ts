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
 * mobile/supportAppeal.ts), shown only while utils/supportRowVisible's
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
  /** Rows answered and seen in this session. A refresh queued before a tap
   *  reads the log from before it; these keep it from bringing the row, or
   *  the bell's count, back. */
  supportRowsAnswered: string[];
  supportRowsSeen: string[];
  /** The row the device log has open, less what this session answered; a row
   *  this session saw stays, with its id as `supportRowSeenId` (the bell). */
  setSupportRow: (row: SupportRow | null, seenId: string | null) => void;
  noteSupportRowAnswered: (id: string) => void;
  noteSupportRowSeen: (id: string) => void;
}

export const createSupportSlice: AppSlice<SupportSlice> = (set) => ({
  supportProducts: [],
  supporterUntil: null,
  setSupportProducts: (supportProducts) => set({ supportProducts }),
  setSupporterUntil: (supporterUntil) => set({ supporterUntil }),
  supportRow: null,
  supportRowSeenId: null,
  supportRowsAnswered: [],
  supportRowsSeen: [],
  setSupportRow: (row, seenId) =>
    set((s) => {
      const open = row && !s.supportRowsAnswered.includes(row.id) ? row : null;
      const seen = open && s.supportRowsSeen.includes(open.id) ? open.id : seenId;
      return { supportRow: open, supportRowSeenId: seen };
    }),
  noteSupportRowAnswered: (id) =>
    set((s) => ({
      supportRowsAnswered: [...s.supportRowsAnswered, id],
      supportRow: s.supportRow?.id === id ? null : s.supportRow,
    })),
  noteSupportRowSeen: (id) =>
    set((s) => ({ supportRowsSeen: [...s.supportRowsSeen, id], supportRowSeenId: id })),
});
