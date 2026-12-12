import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { FEATURE_SIGNALS, trackFeatureSignal } from '../../api/featureUsage';
import { venueRowToPin } from '../../api/venues';
import { DESIGNLAB_VENUE_ROW } from '../../test/fixtures/designLabVenueRow';
import { SKLUB_VENUE_ROW } from '../../test/fixtures/sklubVenueRow';
import { VENUE_SIGNALS, trackVenueSignal, venueSignal } from '../venueSignals';

vi.mock('../../api/featureUsage', async (orig) => ({
  ...(await orig<typeof import('../../api/featureUsage')>()),
  trackFeatureSignal: vi.fn(async () => true),
}));

describe('venue counters', () => {
  it('names the venue and the thing counted, one label each, never shared', () => {
    const all = Object.values(VENUE_SIGNALS).flatMap((v) => Object.values(v));
    expect(new Set(all).size).toBe(all.length);
    for (const [venue, labels] of Object.entries(VENUE_SIGNALS)) {
      for (const [kind, label] of Object.entries(labels)) {
        expect(label).toBe(`venue_${venue}_${kind}`);
        expect(FEATURE_SIGNALS).toContain(label);
      }
    }
  });

  it('has a counter for every venue reIS ships a row for', () => {
    for (const row of [SKLUB_VENUE_ROW, DESIGNLAB_VENUE_ROW]) {
      expect(venueSignal(venueRowToPin(row)!.id, 'card'), row.id).toBeTruthy();
    }
  });

  it('only S-klub has a lunch tab to count', () => {
    expect(venueSignal('venue:sklub', 'lunch')).toBe('venue_sklub_lunch');
    expect(venueSignal('venue:designlab', 'lunch')).toBeNull();
  });

  it('counts nothing for a pin that is not a venue, or a venue with no row here', () => {
    expect(venueSignal('pin:abc', 'card')).toBeNull();
    expect(venueSignal('venue:unknown', 'card')).toBeNull();
    vi.mocked(trackFeatureSignal).mockClear();
    trackVenueSignal('venue:unknown', 'menu');
    expect(trackFeatureSignal).not.toHaveBeenCalled();
  });

  it("sends the venue's own label", () => {
    vi.mocked(trackFeatureSignal).mockClear();
    trackVenueSignal('venue:designlab', 'menu');
    expect(trackFeatureSignal).toHaveBeenCalledWith('venue_designlab_menu');
  });

  // The card is ONE shared component for the phone sheet, the iPad rail and the
  // extension's panel, so counting inside it counts all three. Pinned so a
  // venue-card rewrite cannot move a call to one surface.
  it('is counted inside the shared components, not in one tree', () => {
    const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');
    expect(read('components/CampusMap/VenueCard.tsx')).toContain("useVenueSignal(pin.id, 'card')");
    expect(read('components/CampusMap/VenueHeader.tsx')).toContain("'link'");
    expect(read('components/Jidelnicek/VenueMenuTab.tsx')).toContain(
      "useVenueSignal(pin.id, 'lunch', shown)"
    );
    expect(read('store/slices/createSocietyPinsSlice.ts')).toContain("'menu'");
  });
});
