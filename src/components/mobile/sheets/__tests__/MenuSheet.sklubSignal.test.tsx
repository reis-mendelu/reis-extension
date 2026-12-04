import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MenuSheet } from '../MenuSheet';
import { useAppStore } from '../../../../store/useAppStore';
import { venueRowToPin } from '../../../../api/venues';
import { trackFeatureSignal } from '../../../../api/featureUsage';
import { SKLUB_VENUE_ROW } from '../../../../test/fixtures/sklubVenueRow';
import type { OutletMenu } from '../../../../types/menuTypes';

vi.mock('../../../../api/featureUsage', async (orig) => ({
  ...(await orig<typeof import('../../../../api/featureUsage')>()),
  trackFeatureSignal: vi.fn(async () => true),
}));

const MENU: OutletMenu[] = ['X', 'KA', 'JAK'].map((outlet) => ({
  outlet,
  days: [{ date: '9. 11. 2026', soup: null, mainDishes: [`Jídlo ${outlet}`] }],
}));
const sent = () => vi.mocked(trackFeatureSignal).mock.calls.map((c) => c[0]);

describe('MenuSheet — S-klub tab counter', () => {
  beforeEach(() => {
    vi.mocked(trackFeatureSignal).mockClear();
    useAppStore.setState({
      language: 'cz',
      menu: MENU,
      now: new Date('2026-11-09T09:00:00Z'),
      userFaculty: 'PEF',
      venuePins: [venueRowToPin(SKLUB_VENUE_ROW)!],
      sklubMenu: [],
    } as never);
  });

  it('counts the tab when it is shown, not when it is only on offer', () => {
    render(<MenuSheet dayIso="2026-11-09" onClose={() => {}} />);
    expect(sent()).not.toContain('venue_sklub_lunch');
    fireEvent.click(screen.getByRole('button', { name: 'S-klub' }));
    expect(sent()).toContain('venue_sklub_lunch');
  });
});
