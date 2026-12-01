import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { SchoolInstallsCard } from '../SchoolInstallsCard';

const plain = (s: string | null) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ');

describe('SchoolInstallsCard', () => {
  beforeEach(() => useAppStore.setState({ language: 'cz', adminSchoolInstalls: null } as never));
  afterEach(cleanup);

  it('renders nothing until its own read lands', () => {
    const { container } = render(<SchoolInstallsCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows one row per school, by its name, small counts as under 5', () => {
    useAppStore.setState({
      adminSchoolInstalls: {
        schools: [
          { school: 'mendelu', today: 812, d7: 1650, d30: 2104 },
          { school: 'vse', today: -1, d7: 6, d30: 11 },
        ],
      },
    } as never);
    render(<SchoolInstallsCard />);

    const card = screen.getByRole('region', { name: 'Instalace podle školy' });
    const rows = within(card).getAllByRole('row');
    // the header and two schools
    expect(rows).toHaveLength(3);
    expect(plain(rows[1]!.textContent)).toContain('MENDELU');
    expect(plain(rows[1]!.textContent)).toContain('2 104');
    expect(plain(rows[2]!.textContent)).toContain('VŠE');
    expect(plain(rows[2]!.textContent)).toContain('< 5');
  });

  it('names an id it does not know by the id itself', () => {
    useAppStore.setState({
      language: 'en',
      adminSchoolInstalls: { schools: [{ school: 'muni', today: 0, d7: 0, d30: 7 }] },
    } as never);
    render(<SchoolInstallsCard />);

    expect(screen.getByRole('region', { name: 'Installs by school' })).toBeTruthy();
    expect(screen.getByText('muni')).toBeTruthy();
  });
});
