import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';

const answer = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../../../../mobile/supportAppeal', async () => {
  const { useAppStore } = await import('../../../../store/useAppStore');
  return {
    answerSupportRow: () => {
      answer();
      useAppStore.getState().setSupportRow(null, useAppStore.getState().supportRowSeenId);
      return Promise.resolve();
    },
    markSupportRowSeen: () => {
      const s = useAppStore.getState();
      if (s.supportRow) s.setSupportRow(s.supportRow, s.supportRow.id);
      return Promise.resolve();
    },
  };
});

import { NotificationsSheet } from '../NotificationsSheet';
import { HeaderActions } from '../../screens/HeaderActions';
import { useAppStore } from '../../../../store/useAppStore';
import type { SupportRow } from '../../../../utils/supportAppeal';

/**
 * Podpořit reIS's rows in the phone's Novinky (step 2): one line and a button,
 * "Teď ne" beside it, counted once on the bell per ask.
 */
const product = {
  id: 'cz.reis.app.support.99',
  price: 99,
  priceString: '99 Kč',
  currencyCode: 'CZK',
};
const OCT = new Date('2026-10-02T10:00:00Z');

function reset(row: SupportRow | null, over: Record<string, unknown> = {}) {
  useAppStore.setState({
    language: 'cz',
    notifications: {
      data: [],
      status: 'success',
      readIds: new Set(),
      viewedIds: new Set(),
      seenDeadlineAlertIds: new Set(),
    },
    exams: { data: [] },
    odevzdavarny: [],
    cvicneTests: [],
    now: OCT,
    appUpdate: null,
    mobileSheets: [],
    supportProducts: [product],
    supporterUntil: null,
    supportRow: row,
    supportRowSeenId: null,
    demoMode: false,
    ...over,
  } as never);
}

const appeal: SupportRow = { kind: 'appeal', id: 'appeal:2026-10:1' };

describe('Podpořit reIS in Novinky', () => {
  beforeEach(() => {
    answer.mockClear();
    reset(appeal);
  });

  it('the launch row says what Dominik agreed and opens the support sheet', () => {
    reset({ kind: 'launch', id: 'launch' });
    render(<NotificationsSheet onClose={vi.fn()} />);
    expect(screen.getByText('reIS teď můžeš podpořit')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Podpořit' }));
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({ kind: 'support' });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('support-row')).toBeNull();
  });

  it('"Teď ne" takes it away without opening anything', () => {
    render(<NotificationsSheet onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Teď ne' }));
    expect(answer).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().mobileSheets).toEqual([]);
    expect(screen.queryByTestId('support-row')).toBeNull();
  });

  it('the expiry row thanks and offers "Obnovit"', () => {
    reset({ kind: 'expiry', id: 'expiry:2026-10-01T10:00:00.000Z' });
    render(<NotificationsSheet onClose={vi.fn()} />);
    expect(screen.getByText('Tvůj odznak vypršel. Díky za podporu.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Obnovit' }));
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({ kind: 'support' });
  });

  it('goes at once when a badge is bought from Profil', () => {
    render(<NotificationsSheet onClose={vi.fn()} />);
    expect(screen.getByTestId('support-row')).toBeInTheDocument();
    act(() => useAppStore.setState({ supporterUntil: '2026-11-01T10:00:00.000Z' }));
    expect(screen.queryByTestId('support-row')).toBeNull();
  });

  it('never without the products, and never in January', () => {
    reset(appeal, { supportProducts: [] });
    const { unmount } = render(<NotificationsSheet onClose={vi.fn()} />);
    expect(screen.queryByTestId('support-row')).toBeNull();
    unmount();
    reset(appeal, { now: new Date('2027-01-04T10:00:00Z') });
    render(<NotificationsSheet onClose={vi.fn()} />);
    expect(screen.queryByTestId('support-row')).toBeNull();
  });

  it('never in the demo (App Review), even carried over from before it', () => {
    reset(appeal, { demoMode: true });
    render(<NotificationsSheet onClose={vi.fn()} />);
    expect(screen.queryByTestId('support-row')).toBeNull();
  });

  it('counts once on the bell, until Novinky is opened with it in', () => {
    const { unmount } = render(<HeaderActions />);
    expect(screen.getByRole('button', { name: 'Oznámení' })).toHaveTextContent('1');
    unmount();
    const sheet = render(<NotificationsSheet onClose={vi.fn()} />);
    expect(useAppStore.getState().supportRowSeenId).toBe('appeal:2026-10:1');
    sheet.unmount();
    render(<HeaderActions />);
    expect(screen.getByRole('button', { name: 'Oznámení' })).not.toHaveTextContent('1');
  });

  it('a later ask lights the bell again', () => {
    reset({ kind: 'appeal', id: 'appeal:2026-10:2' }, { supportRowSeenId: 'appeal:2026-10:1' });
    render(<HeaderActions />);
    expect(screen.getByRole('button', { name: 'Oznámení' })).toHaveTextContent('1');
  });
});
