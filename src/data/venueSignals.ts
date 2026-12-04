import { trackFeatureSignal } from '../api/featureUsage';
import type { FeatureSignal } from '../api/featureUsage';

/**
 * Which feature counter belongs to which venue (`venues` table, pin id
 * `venue:<id>`). A venue's count is handed to the venue itself, so each has
 * labels of its own and a new venue gets labels with it: a migration widens
 * the whitelist (docs/feature-counters.md), then a row here. A venue with no
 * row counts nothing, which `venueSignals.test.ts` pins to the table below.
 *
 * - `card`: its card was shown on the map, on any surface.
 * - `menu`: a menu category was tapped (not the one a wide layout opens by
 *   default: that is a view, and `card` has it).
 * - `link`: directions or Instagram tapped.
 * - `lunch`: its tab in the Jídelníček was shown. Only a venue with a lunch
 *   offer has one.
 */
export type VenueSignalKind = 'card' | 'menu' | 'link' | 'lunch';

export const VENUE_SIGNALS: Record<
  string,
  { card: FeatureSignal; menu: FeatureSignal; link: FeatureSignal; lunch?: FeatureSignal }
> = {
  sklub: {
    card: 'venue_sklub_card',
    menu: 'venue_sklub_menu',
    link: 'venue_sklub_link',
    lunch: 'venue_sklub_lunch',
  },
  designlab: {
    card: 'venue_designlab_card',
    menu: 'venue_designlab_menu',
    link: 'venue_designlab_link',
  },
};

/** The label for a venue pin (`venue:sklub`) and a kind, or null: no count. */
export function venueSignal(pinId: string, kind: VenueSignalKind): FeatureSignal | null {
  if (!pinId.startsWith('venue:')) return null;
  return VENUE_SIGNALS[pinId.slice('venue:'.length)]?.[kind] ?? null;
}

/** Count this install for a venue's `kind`, once per app session (the latch is trackFeatureSignal's). */
export function trackVenueSignal(pinId: string, kind: VenueSignalKind): void {
  const signal = venueSignal(pinId, kind);
  if (signal) void trackFeatureSignal(signal);
}
