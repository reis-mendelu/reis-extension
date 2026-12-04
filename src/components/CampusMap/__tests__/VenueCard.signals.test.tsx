import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { SocietyPinCard } from '../SocietyPinCard';
import { useAppStore } from '../../../store/useAppStore';
import { BUNDLED_SOCIETIES } from '../../../data/societies';
import { venueRowToPin } from '../../../api/venues';
import { trackFeatureSignal } from '../../../api/featureUsage';
import { SKLUB_VENUE_ROW } from '../../../test/fixtures/sklubVenueRow';
import { DESIGNLAB_VENUE_ROW } from '../../../test/fixtures/designLabVenueRow';

vi.mock('../../../api/featureUsage', async (orig) => ({
  ...(await orig<typeof import('../../../api/featureUsage')>()),
  trackFeatureSignal: vi.fn(async () => true),
}));
const wide = vi.hoisted(() => ({ value: false }));
vi.mock('../../../hooks/ui/useWideViewport', () => ({ useWideViewport: () => wide.value }));

const sklub = venueRowToPin(SKLUB_VENUE_ROW)!;
const designLab = venueRowToPin(DESIGNLAB_VENUE_ROW)!;
const sent = () => vi.mocked(trackFeatureSignal).mock.calls.map((c) => c[0]);

beforeEach(() => {
  wide.value = false;
  vi.mocked(trackFeatureSignal).mockClear();
  useAppStore.setState({
    language: 'cz',
    // Mon 9 Nov 2026, 13:30 in Prague.
    now: new Date('2026-11-09T12:30:00Z'),
    venueMenuSection: null,
    sklubMenu: [],
    mapEvents: [],
    societies: {
      ...BUNDLED_SOCIETIES,
      sklub: { ...BUNDLED_SOCIETIES.reis!, id: 'sklub', name: 'S-klub Pixie', shortName: 'S-klub' },
      designlab: {
        ...BUNDLED_SOCIETIES.reis!,
        id: 'designlab',
        name: 'Design Lab MENDELU',
        shortName: 'Design Lab',
      },
    },
  } as never);
});
afterEach(cleanup);

describe('Design Lab venue card', () => {
  it('shows what is there: the espresso bar, rental prices, hours, Instagram', () => {
    render(<SocietyPinCard pin={designLab} />);
    expect(screen.getByText('Espresso bar a galerie · Budova F10')).toBeTruthy();
    expect(screen.getByText('Espresso bar')).toBeTruthy();
    expect(screen.getByText('Pronájem a výstavy')).toBeTruthy();
    expect(screen.getByText(/Po–Čt 7:30–18:00, Pá 7:30–15:00/)).toBeTruthy();
    expect(screen.getByText('Instagram').closest('a')!.getAttribute('href')).toBe(
      'https://www.instagram.com/design_lab_mendelu/'
    );
  });

  it('is open on a weekday afternoon and closed on a Friday evening', () => {
    render(<SocietyPinCard pin={designLab} />);
    expect(screen.getByTestId('venue-status').textContent).toBe('Otevřeno');
    cleanup();
    // Fri 13 Nov 2026, 16:00 in Prague: the espresso bar closes at 15:00 on Fridays.
    useAppStore.setState({ now: new Date('2026-11-13T15:00:00Z') } as never);
    render(<SocietyPinCard pin={designLab} />);
    expect(screen.getByTestId('venue-status').textContent).toBe('Zavřeno');
  });

  it('shows the rental prices as prices and the placeholder menu as it is', () => {
    wide.value = true;
    render(<SocietyPinCard pin={designLab} />);
    // Wide: the first category (the espresso bar) is open; its price is "–", not "– Kč".
    expect(screen.getAllByText('–').length).toBeGreaterThan(0);
    expect(screen.queryByText('– Kč')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pronájem a výstavy' }));
    expect(screen.getByText('5000 Kč')).toBeTruthy();
    expect(screen.getByText('20000 Kč')).toBeTruthy();
  });
});

describe('venue counters on the card', () => {
  it("counts the card as shown, under the venue's own label", () => {
    render(<SocietyPinCard pin={designLab} />);
    expect(sent()).toEqual(['venue_designlab_card']);
    cleanup();
    vi.mocked(trackFeatureSignal).mockClear();
    render(<SocietyPinCard pin={sklub} />);
    expect(sent()).toEqual(['venue_sklub_card']);
  });

  it('counts a tapped menu category, on the phone grid and on the wide chips alike', () => {
    for (const isWide of [false, true]) {
      wide.value = isWide;
      useAppStore.setState({ mapSelection: { kind: 'societyPin', pin: designLab } } as never);
      vi.mocked(trackFeatureSignal).mockClear();
      render(<SocietyPinCard pin={designLab} />);
      fireEvent.click(screen.getByRole('button', { name: /Pronájem a výstavy/ }));
      expect(sent(), `wide=${isWide}`).toContain('venue_designlab_menu');
      cleanup();
    }
  });

  it('does not count the category a wide layout opens on its own, nor closing one', () => {
    wide.value = true;
    useAppStore.setState({ mapSelection: { kind: 'societyPin', pin: designLab } } as never);
    render(<SocietyPinCard pin={designLab} />);
    useAppStore.getState().setVenueMenuSection(null);
    expect(sent()).toEqual(['venue_designlab_card']);
  });

  it('counts Instagram and a middle-click on the route, never a right-click', () => {
    render(<SocietyPinCard pin={designLab} />);
    vi.mocked(trackFeatureSignal).mockClear();
    const route = screen.getByText('Trasa sem').closest('a')!;
    fireEvent(route, new MouseEvent('auxclick', { bubbles: true, button: 2 }));
    expect(sent()).toEqual([]);
    fireEvent(route, new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(sent()).toEqual(['venue_designlab_link']);
    vi.mocked(trackFeatureSignal).mockClear();
    const insta = screen.getByText('Instagram').closest('a')!;
    insta.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(insta);
    expect(sent()).toEqual(['venue_designlab_link']);
  });
});
