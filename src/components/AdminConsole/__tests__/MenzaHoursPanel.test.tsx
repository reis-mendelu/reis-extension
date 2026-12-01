/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MenzaHoursPanel } from '../MenzaHoursPanel';
import { useAppStore } from '../../../store/useAppStore';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from 'sonner';

const setMenzaHours = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  setMenzaHours.mockResolvedValue(true);
  useAppStore.setState({
    language: 'cz',
    menuFetchedAt: 1,
    menuScrapedHours: {
      X: ['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30'],
      Pizza: [
        'Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30',
        'Pá 8:00 - 13:00 výdej pizzy 10:30 - 13:00',
      ],
    },
    menzaHoursOverrides: {},
    setMenzaHours,
  } as any);
});

const row = (outlet: string) => within(screen.getByTestId(`admin-menza-hours-${outlet}`));

describe('MenzaHoursPanel', () => {
  it('lists the four places, each with what SKM says now', () => {
    render(<MenzaHoursPanel />);
    for (const outlet of ['X', 'JAK', 'KA', 'Pizza']) {
      expect(screen.getByTestId(`admin-menza-hours-${outlet}`)).toBeInTheDocument();
    }
    expect(
      row('X').getByText(/SKM teď píše:.*Po-Čt 11:00 - 15:00 · Pá 11:00 - 13:30/)
    ).toBeInTheDocument();
    expect(row('JAK').getByText(/SKM teď píše: nic/)).toBeInTheDocument();
  });

  it('starts the Czech box from the hours students see, so one line can be fixed', () => {
    render(<MenzaHoursPanel />);
    const box = row('Pizza').getAllByRole('textbox')[0] as HTMLTextAreaElement;
    expect(box.value).toBe(
      'Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30\nPá 8:00 - 13:00 výdej pizzy 10:30 - 13:00'
    );
  });

  it('saves what the admin typed, as trimmed lines in both languages', async () => {
    render(<MenzaHoursPanel />);
    const [cz, en] = row('Pizza').getAllByRole('textbox');
    fireEvent.change(cz!, {
      target: { value: 'Po-Čt 8:00 - 15:00 výdej 10:00 - 14:20 \n\nPá 8:00 - 13:30' },
    });
    fireEvent.change(en!, { target: { value: 'Mon-Thu 8:00 - 15:00' } });
    fireEvent.click(row('Pizza').getByRole('button', { name: 'Uložit' }));
    await waitFor(() =>
      expect(setMenzaHours).toHaveBeenCalledWith('Pizza', {
        cz: ['Po-Čt 8:00 - 15:00 výdej 10:00 - 14:20', 'Pá 8:00 - 13:30'],
        en: ['Mon-Thu 8:00 - 15:00'],
      })
    );
    expect(toast.success).toHaveBeenCalled();
  });

  it('cannot save an empty box: clearing is "use SKM’s", not an empty set of hours', () => {
    render(<MenzaHoursPanel />);
    const [cz] = row('JAK').getAllByRole('textbox');
    expect((cz as HTMLTextAreaElement).value).toBe('');
    expect(row('JAK').getByRole('button', { name: 'Uložit' })).toBeDisabled();
  });

  it('marks a place with an override, and gives SKM’s wording back on request', async () => {
    useAppStore.setState({
      menzaHoursOverrides: { Pizza: { cz: ['Po-Čt 8:00 - 15:00'], en: [] } },
    } as any);
    render(<MenzaHoursPanel />);
    expect(row('Pizza').getByText('Tvoje znění')).toBeInTheDocument();
    expect(row('X').queryByText('Tvoje znění')).not.toBeInTheDocument();
    fireEvent.click(row('Pizza').getByRole('button', { name: 'Vrátit znění SKM' }));
    await waitFor(() => expect(setMenzaHours).toHaveBeenCalledWith('Pizza', null));
  });

  it('says so, and keeps the text, when the save failed', async () => {
    setMenzaHours.mockResolvedValue(false);
    render(<MenzaHoursPanel />);
    const [cz] = row('X').getAllByRole('textbox');
    fireEvent.change(cz!, { target: { value: 'Po-Čt 11:00 - 15:30' } });
    fireEvent.click(row('X').getByRole('button', { name: 'Uložit' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect((cz as HTMLTextAreaElement).value).toBe('Po-Čt 11:00 - 15:30');
  });

  it('asks the admin to come back while the menu has not loaded', () => {
    useAppStore.setState({ menuFetchedAt: null } as any);
    render(<MenzaHoursPanel />);
    expect(screen.queryByTestId('admin-menza-hours-X')).not.toBeInTheDocument();
    expect(screen.getByText(/ještě nenačetl/)).toBeInTheDocument();
  });
});
