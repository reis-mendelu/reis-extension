import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { createElement } from 'react';

/**
 * Podpořit reIS is merged but DORMANT until Dominik creates the products in
 * App Store Connect and Play Console (spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md, step 3). The store
 * is the switch: no products, nothing shows.
 *
 * Off has to mean nothing:
 * - outside the Capacitor app (the extension, the dev webapp, the web preview)
 *   the purchase plugin is never even loaded, and no chip renders;
 * - inside the app, a store that answers with no products renders no chip;
 * - only products, or a badge already paid for, put anything on Profil.
 */

let kind: 'capacitor' | 'extension' | 'web' = 'web';
vi.mock('../../platform', () => ({ getPlatform: () => ({ kind }) }));
vi.mock('../../hooks/data/usePersonPhoto', () => ({ usePersonPhoto: () => null }));
vi.mock('../../services/storage/IndexedDBService', () => ({
  SUPPORTER_UNTIL_KEY: 'supporter_until',
  SUPPORT_GRANTED_KEY: 'supporter_granted',
  IndexedDBService: { get: vi.fn(async () => undefined), set: vi.fn(async () => {}) },
}));

const plugin = vi.hoisted(() => ({
  loaded: 0,
  products: [] as {
    identifier: string;
    price: number;
    priceString: string;
    currencyCode: string;
  }[],
}));
vi.mock('@capgo/native-purchases', () => {
  plugin.loaded++;
  return {
    PURCHASE_TYPE: { INAPP: 'inapp', SUBS: 'subs' },
    NativePurchases: {
      isBillingSupported: async () => ({ isBillingSupported: true }),
      getProducts: async () => ({ products: plugin.products }),
      getPurchases: async () => ({ purchases: [] }),
    },
  };
});

import { ProfileIdentity } from '../../components/mobile/screens/profile/ProfileIdentity';
import { loadSupport } from '../../mobile/support';
import { useAppStore } from '../../store/useAppStore';

const chip = () => screen.queryByTestId('support-chip');

beforeEach(() => {
  useAppStore.setState({
    fullName: 'Klára Nováková',
    studentId: '123456',
    supportProducts: [],
    supporterUntil: null,
    now: new Date(),
  });
});
afterEach(() => {
  cleanup();
  kind = 'web';
  plugin.products = [];
});

describe('Podpořit reIS is dormant', () => {
  it('outside the app: the plugin is never loaded and nothing shows', async () => {
    for (const k of ['web', 'extension'] as const) {
      kind = k;
      await loadSupport();
    }
    expect(plugin.loaded).toBe(0);
    render(createElement(ProfileIdentity));
    expect(chip()).toBeNull();
    expect(screen.queryByTestId('supporter-heart')).toBeNull();
  });

  it('in the app, a store with no products shows no chip', async () => {
    kind = 'capacitor';
    await loadSupport();
    expect(useAppStore.getState().supportProducts).toEqual([]);
    render(createElement(ProfileIdentity));
    expect(chip()).toBeNull();
  });

  it('the products are the switch: with them the chip appears', async () => {
    kind = 'capacitor';
    plugin.products = [
      {
        identifier: 'cz.reis.app.support.99',
        price: 99,
        priceString: '99,00 Kč',
        currencyCode: 'CZK',
      },
    ];
    await loadSupport();
    render(createElement(ProfileIdentity));
    expect(chip()?.textContent).toBe('Podpořit');
    expect(chip()?.tagName).toBe('BUTTON');
  });

  it('a badge already paid for still shows, offline, but cannot open a sheet with nothing to buy', () => {
    useAppStore.setState({ supporterUntil: new Date(Date.now() + 86_400_000).toISOString() });
    render(createElement(ProfileIdentity));
    expect(chip()?.textContent).toMatch(/^Podporovatel do \d{1,2}\. \d{1,2}\.$/);
    expect(chip()?.tagName).toBe('SPAN');
    expect(screen.getByTestId('supporter-heart')).toBeTruthy();
  });

  it('an ended badge shows nothing', () => {
    useAppStore.setState({ supporterUntil: new Date(Date.now() - 1000).toISOString() });
    render(createElement(ProfileIdentity));
    expect(chip()).toBeNull();
    expect(screen.queryByTestId('supporter-heart')).toBeNull();
  });

  it('a badge that ends while Profil stays open goes with the next clock tick', () => {
    const end = Date.now() + 60_000;
    useAppStore.setState({ supporterUntil: new Date(end).toISOString(), now: new Date() });
    render(createElement(ProfileIdentity));
    expect(screen.getByTestId('supporter-heart')).toBeTruthy();
    act(() => useAppStore.setState({ now: new Date(end + 1) }));
    expect(chip()).toBeNull();
    expect(screen.queryByTestId('supporter-heart')).toBeNull();
  });
});
