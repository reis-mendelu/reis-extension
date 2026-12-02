import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
const signal = vi.hoisted(() => vi.fn());
vi.mock('../../../../hooks/useScreenSignal', () => ({ useScreenSignal: signal }));
const buySupport = vi.hoisted(() => vi.fn());
vi.mock('../../../../mobile/support', () => ({ buySupport }));
const refreshSupportAppeal = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../../../../mobile/supportAppeal', () => ({ refreshSupportAppeal }));

import { SupportSheet } from '../SupportSheet';
import { priceLabel } from '../supportPrice';
import { useAppStore } from '../../../../store/useAppStore';

const product = (amount: number) => ({
  id: `cz.reis.app.support.${amount}`,
  price: amount,
  priceString: `${amount},00 Kč`,
  currencyCode: 'CZK',
});

beforeEach(() => {
  vi.clearAllMocks();
  useAppStore.setState({
    language: 'cz',
    supportProducts: [product(49), product(99), product(249)],
    mobileSheets: [{ kind: 'support' }],
  });
});
afterEach(cleanup);

/** Intl puts a no-break space before "Kč". */
const plain = (s: string | null) => (s ?? '').replace(/\u00a0/g, ' ');

const renderSheet = () =>
  render(createElement(SupportSheet, { onClose: () => useAppStore.getState().popSheet() }));

describe('SupportSheet', () => {
  it('offers three amounts with 99 Kč selected, and says the one line', () => {
    renderSheet();
    const radios = screen.getAllByTestId('support-amount');
    expect(radios.map((r) => plain(r.textContent))).toEqual(['49 Kč', '99 Kč', '249 Kč']);
    expect(radios.map((r) => r.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    expect(plain(screen.getByTestId('support-buy').textContent)).toBe('Podpořit za 99 Kč');
    expect(
      screen.getByText('Dostaneš odznak podporovatele na 30 dní. Peníze jdou na provoz reIS.')
    ).toBeTruthy();
    expect(signal).toHaveBeenCalledWith('screen_support');
  });

  it('a tap on another amount changes the button', () => {
    renderSheet();
    fireEvent.click(screen.getAllByTestId('support-amount')[2]!);
    expect(plain(screen.getByTestId('support-buy').textContent)).toBe('Podpořit za 249 Kč');
  });

  it('a purchase thanks the student and closes the sheet', async () => {
    buySupport.mockResolvedValue({ kind: 'bought', end: '2026-12-31T23:30:00.000Z' });
    renderSheet();
    fireEvent.click(screen.getByTestId('support-buy'));
    await waitFor(() => expect(useAppStore.getState().mobileSheets).toEqual([]));
    expect(buySupport).toHaveBeenCalledWith('cz.reis.app.support.99');
    expect(toast.success).toHaveBeenCalledWith('Díky za podporu! Odznak máš do 1. 1.');
    // Recorded at once: the badge ends this window's asks even if reIS next
    // opens after it lapsed.
    expect(refreshSupportAppeal).toHaveBeenCalledTimes(1);
  });

  it('a deferred purchase says the badge comes at the next open, and closes', async () => {
    buySupport.mockResolvedValue({ kind: 'deferred' });
    renderSheet();
    fireEvent.click(screen.getByTestId('support-buy'));
    await waitFor(() => expect(useAppStore.getState().mobileSheets).toEqual([]));
    expect(toast).toHaveBeenCalledWith(
      'Platba prošla. Odznak se ukáže při příštím otevření reISu.'
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('a cancelled purchase says nothing and leaves the sheet open', async () => {
    buySupport.mockResolvedValue({ kind: 'cancelled' });
    renderSheet();
    fireEvent.click(screen.getByTestId('support-buy'));
    await waitFor(() => expect(buySupport).toHaveBeenCalled());
    expect(toast).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(useAppStore.getState().mobileSheets).toEqual([{ kind: 'support' }]);
  });

  // Dominik, 2026-12-02: "remove that". On iOS the badge comes back by itself
  // from the Apple ID's history at every start.
  it('has no Obnovit nákupy link', () => {
    renderSheet();
    expect(screen.queryByText('Obnovit nákupy')).toBeNull();
  });

  it('never uses the words of a gift or a subscription', async () => {
    const cs = (await import('../../../../i18n/locales/cs.json')).default as unknown as {
      mobile: { support: unknown };
    };
    // Every string, the Novinky rows' (step 2) nested under `row` included.
    const text = JSON.stringify(cs.mobile.support).toLowerCase();
    for (const word of ['dar', 'sbírk', 'příspěv', 'předplat', 'donat'])
      expect(text, word).not.toMatch(new RegExp(`\\b${word}`));
  });

  it('formats a whole price without decimals, and keeps the store text otherwise', () => {
    expect(plain(priceLabel(product(99), 'cz'))).toBe('99 Kč');
    expect(priceLabel({ ...product(99), price: 4.99, priceString: '€4.99' }, 'en')).toBe('€4.99');
  });

  it('a purchase that finishes after Back closed its sheet does not close a new one', async () => {
    let answer: (v: unknown) => void = () => {};
    buySupport.mockReturnValueOnce(new Promise((r) => (answer = r)));
    const first = renderSheet();
    fireEvent.click(screen.getByTestId('support-buy'));
    // Android Back pops it, the student opens Podpořit again.
    first.unmount();
    renderSheet();
    await act(async () => answer({ kind: 'bought', end: '2026-12-31T23:30:00.000Z' }));
    expect(toast.success).toHaveBeenCalled();
    expect(useAppStore.getState().mobileSheets).toEqual([{ kind: 'support' }]);
  });
});
