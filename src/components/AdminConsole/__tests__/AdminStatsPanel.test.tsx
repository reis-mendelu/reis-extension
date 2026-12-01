import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { AdminStatsPanel } from '../AdminStatsPanel';

const STATS = {
  today: 86,
  d7: 420,
  d30: 426,
  daily: [
    { day: '2026-09-14', active: 330, newDevices: 283, returningDevices: 47 },
    { day: '2026-09-15', active: 86, newDevices: 21, returningDevices: 65 },
  ],
  byPlatform: [
    { key: 'ios', devices: 349 },
    { key: 'unknown', devices: 7 },
  ],
  byFaculty: [
    { key: 'PEF', devices: 224 },
    { key: 'ICV', devices: -1 },
  ],
  day: {
    day: '2026-09-15',
    active: 86,
    newDevices: 21,
    returningDevices: 65,
    byPlatform: [{ key: 'ios', devices: 77 }],
  },
};

describe('AdminStatsPanel', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      adminStatsLoading: false,
      adminStatsDay: null,
      adminStats: STATS,
      // Reset explicitly: the store is module-level, so a test that seeds the
      // feature half would otherwise leak it into every test after it.
      adminFeatureStats: null,
      adminRetention: null,
      adminProgrammes: null,
      selectAdminStatsDay: vi.fn(async () => {}),
    } as never);
  });

  it('shows the three totals and says it counts devices, not people', () => {
    render(<AdminStatsPanel />);
    expect(screen.getByText('86')).toBeInTheDocument();
    expect(screen.getByText('420')).toBeInTheDocument();
    expect(screen.getByText('426')).toBeInTheDocument();
    expect(screen.getByText(/Aktivní zařízení, ne lidé/)).toBeInTheDocument();
  });

  // The split is the point of the whole redesign — "86 today" says nothing
  // about whether reIS is being discovered or actually kept.
  it("shows today's new/returning split under the Dnes tile", () => {
    render(<AdminStatsPanel />);
    expect(screen.getByText('noví: 21 · stávající: 65')).toBeInTheDocument();
  });

  // The RPC's date spine always ends on today, but a caller that hands back an
  // empty window must not take the panel down with it.
  it('omits the split when the window has no days', () => {
    useAppStore.setState({ adminStats: { ...STATS, daily: [] } } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('86')).toBeInTheDocument();
    expect(screen.queryByText(/noví:/)).not.toBeInTheDocument();
  });

  it('renders a suppressed group as "under 5" rather than a number', () => {
    render(<AdminStatsPanel />);
    expect(screen.getByText('méně než 5')).toBeInTheDocument();
    expect(screen.queryByText('-1')).not.toBeInTheDocument();
  });

  // GA4's "(not set)" convention: a dimension that was added after launch has
  // legitimately-unknown rows, and they stay a labelled bar rather than being
  // dropped from the denominator — bars that do not sum to the total are a lie.
  // Spec 2026-10-09: what partner pitches quote, per faculty + programme.
  it('shows the programme breakdown, naming the unknown-programme bucket', () => {
    useAppStore.setState({
      adminProgrammes: [
        { key: 'PEF B-OI', devices: 312 },
        { key: 'PEF ?', devices: 41 },
      ],
    } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('Podle programu (7 dní)')).toBeInTheDocument();
    expect(screen.getByText('PEF B-OI')).toBeInTheDocument();
    expect(screen.getByText('PEF – program neznámý')).toBeInTheDocument();
  });

  it('keeps the programme breakdown when the usage read failed', () => {
    useAppStore.setState({
      adminStats: null,
      adminProgrammes: [{ key: 'PEF B-OI', devices: 312 }],
    } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('PEF B-OI')).toBeInTheDocument();
  });

  it('labels the unknown bucket instead of hiding it', () => {
    render(<AdminStatsPanel />);
    expect(screen.getByText('neuvedeno')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
  });

  it('renders the picked day with its split and platform breakdown', () => {
    render(<AdminStatsPanel />);
    expect(screen.getByText('2026-09-15')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
    expect(screen.getByText('65')).toBeInTheDocument();
    expect(screen.getByText('77')).toBeInTheDocument();
  });

  // "76 %" is the share of one day's actives that are not new. Calling that
  // "retention" would claim an earlier cohort came back, which it does not
  // measure — hence the deliberately flatter label.
  it('labels the returning share as a composition, not as retention', () => {
    render(<AdminStatsPanel />);
    expect(screen.getByText('76 %')).toBeInTheDocument();
    expect(screen.getByText('z toho stávající')).toBeInTheDocument();
    expect(screen.queryByText(/[Nn]ávratnost/)).not.toBeInTheDocument();
  });

  // The contrast fix lives in the theme tokens (index.css) —
  // --color-warning-content is #111827 (8.26:1 on --color-warning) in both
  // themes — so the semantic alert-warning class alone carries readable text.
  it('keeps the load-failed alert readable — no white-on-amber', () => {
    useAppStore.setState({ adminStats: null, adminStatsLoading: false } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('Statistiky se nepodařilo načíst.').className).toContain(
      'alert-warning'
    );
  });

  it('renders an empty window without crashing or claiming a failure', () => {
    useAppStore.setState({
      adminStats: { ...STATS, daily: [], byPlatform: [], byFaculty: [], day: null },
    } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('Zatím žádná data.')).toBeInTheDocument();
    expect(screen.queryByText('Statistiky se nepodařilo načíst.')).not.toBeInTheDocument();
  });

  // The refresh button's only content is the "↻" glyph, unreadable to a
  // screen reader without a real label.
  it('labels the refresh button for screen readers', () => {
    render(<AdminStatsPanel />);
    expect(screen.getByRole('button', { name: 'Obnovit' })).toBeInTheDocument();
  });

  // A failed first read is exactly when a retry is needed.
  it('keeps the refresh button when the usage read failed', () => {
    useAppStore.setState({ adminStats: null, adminStatsLoading: false } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('Statistiky se nepodařilo načíst.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Obnovit' })).toBeEnabled();
  });

  // The two halves come from different RPCs. An early return on the usage read
  // used to take the feature signals down with it, hiding numbers that had
  // arrived perfectly well.
  it('still shows the feature signals when the usage read failed', () => {
    useAppStore.setState({
      adminStats: null,
      adminStatsLoading: false,
      adminFeatureStats: {
        byFeature: [{ feature: 'map_dwell_3s', installs: 7, hits: 14 }],
        daily: [{ day: '2026-09-22', feature: 'map_dwell_3s', installs: 7 }],
        topEvents: [],
        eventDaily: [],
        eventReach: [],
      },
    } as never);

    render(<AdminStatsPanel />);

    expect(screen.getByText('Statistiky se nepodařilo načíst.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mapa aspoň 3 sekundy/ })).toBeInTheDocument();
  });

  it('still shows the feature signals while the usage read is loading', () => {
    useAppStore.setState({
      adminStats: null,
      adminStatsLoading: true,
      adminFeatureStats: {
        byFeature: [{ feature: 'map_dwell_3s', installs: 7, hits: 14 }],
        daily: [],
        topEvents: [],
        eventDaily: [],
        eventReach: [],
      },
    } as never);

    render(<AdminStatsPanel />);

    expect(screen.getByRole('button', { name: /Mapa aspoň 3 sekundy/ })).toBeInTheDocument();
  });

  // The one number for "how many are we losing": regulars gone 14+ days, as a
  // share of every device that was ever a regular.
  it('shows the share of regulars lost as a single percentage', () => {
    useAppStore.setState({ adminRetention: { regularsEver: 2435, goneQuiet: 97 } } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('4 %')).toBeInTheDocument();
    expect(screen.getByText('Odešli')).toBeInTheDocument();
    expect(screen.getByText(/14\+ dní bez reIS/)).toBeInTheDocument();
    expect(screen.getByText(/přeinstalace se počítá taky/)).toHaveClass('sr-only');
  });

  // Its own RPC: until it answers, or with nobody to lose yet, there is no tile
  // rather than a "0 %" that would read as a measurement.
  it('shows no loss tile without a retention read or with no regulars yet', () => {
    const { unmount } = render(<AdminStatsPanel />);
    expect(screen.queryByText('Odešli')).not.toBeInTheDocument();
    // Unmount first: a store update under a mounted panel renders outside act.
    unmount();

    useAppStore.setState({ adminRetention: { regularsEver: 0, goneQuiet: 0 } } as never);
    render(<AdminStatsPanel />);
    expect(screen.queryByText('Odešli')).not.toBeInTheDocument();
  });

  // Same contract as the feature signals: its own RPC, so a failed usage read
  // must not hide a loss figure that arrived perfectly well.
  it('still shows the loss tile when the usage read failed', () => {
    useAppStore.setState({
      adminStats: null,
      adminStatsLoading: false,
      adminRetention: { regularsEver: 2435, goneQuiet: 97 },
    } as never);
    render(<AdminStatsPanel />);
    expect(screen.getByText('Statistiky se nepodařilo načíst.')).toBeInTheDocument();
    expect(screen.getByText('4 %')).toBeInTheDocument();
  });
});
