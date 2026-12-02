import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { createElement } from 'react';

/**
 * The off-switch for Podpořit reIS's Novinky rows (utils/supportAppealSwitch.ts).
 * #594's lesson: an appeal written into the app needs a way to stop it, and
 * off has to mean inert: nothing read or written on the device, no row, no
 * bell count. It is a constant and nothing else: no request, no Supabase
 * table. The switch that needs no release is the store's (no products,
 * nothing shows: supportIsDormant.test.tsx).
 */
vi.mock('../../utils/supportAppealSwitch', () => ({ SUPPORT_APPEAL_ON: false }));
const idb = vi.hoisted(() => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));
vi.mock('../../services/storage/IndexedDBService', () => ({
  STORE_REVIEW_KEY: 'store_review',
  SUPPORT_APPEAL_KEY: 'support_appeal',
  IndexedDBService: idb,
}));

import { refreshSupportAppeal } from '../../mobile/supportAppeal';
import { SupportAppealRow } from '../../components/mobile/sheets/SupportAppealRow';
import { useAppStore } from '../../store/useAppStore';

afterEach(cleanup);

describe('the support rows are off', () => {
  it('the device is not even read', async () => {
    await refreshSupportAppeal({ today: '2026-10-01', now: Date.parse('2026-10-01T10:00:00Z') });
    expect(idb.get).not.toHaveBeenCalled();
    expect(idb.set).not.toHaveBeenCalled();
  });

  it('a row already open shows nothing', () => {
    useAppStore.setState({
      supportRow: { kind: 'appeal', id: 'appeal:2026-10:1' },
      supportProducts: [
        { id: 'cz.reis.app.support.99', price: 99, priceString: '99 Kč', currencyCode: 'CZK' },
      ],
      supporterUntil: null,
      now: new Date('2026-10-02T10:00:00Z'),
    });
    render(createElement(SupportAppealRow));
    expect(screen.queryByTestId('support-row')).toBeNull();
  });

  it('whatever its value, the switch is a constant, with no import and no request', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/utils/supportAppealSwitch.ts'), 'utf8');
    expect(src).not.toMatch(/^import /m);
    expect(src).not.toMatch(/fetch|supabase|rpc\(/i);
    expect(src).toMatch(/^export const SUPPORT_APPEAL_ON = (true|false);$/m);
  });
});
