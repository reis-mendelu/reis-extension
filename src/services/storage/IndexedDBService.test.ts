/**
 * Tests for IndexedDBService connection self-healing.
 *
 * Production telemetry shows a chronic cluster of
 * "Failed to execute 'transaction' on 'IDBDatabase': The database connection
 * is closing." errors across many slices. Root cause: the singleton caches one
 * connection forever and never reopens when the browser closes it (another tab
 * upgrades the DB, the extension context is invalidated, or an idle connection
 * is reaped). These tests pin the self-healing behavior.
 */

import { describe, it, expect } from 'vitest';
import {
  IndexedDBService,
  INSTALL_ID_KEY,
  STORE_REVIEW_KEY,
  CRITICAL_POPUP_KEY,
  SUPPORTER_UNTIL_KEY,
  SUPPORT_GRANTED_KEY,
  SUPPORT_APPEAL_KEY,
} from './IndexedDBService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const internal = IndexedDBService as any;

describe('IndexedDBService self-healing', () => {
  it('reopens for writes after the connection is closed', async () => {
    await IndexedDBService.set('meta', 'vc_token', { first: true });

    // Close the live handle, then write through the service. The write path
    // (set) must reopen rather than fail against the dead connection.
    const db = await internal.getDB();
    db.close();

    await IndexedDBService.set('meta', 'vc_token', { second: true });
    const result = await IndexedDBService.get('meta', 'vc_token');
    expect(result).toEqual({ second: true });
  });

  it('serves repeated operations after a close (handle is durably restored)', async () => {
    const db = await internal.getDB();
    db.close();

    await IndexedDBService.set('meta', 'a', { v: 1 });
    await IndexedDBService.set('meta', 'b', { v: 2 });
    expect(await IndexedDBService.get('meta', 'a')).toEqual({ v: 1 });
    expect(await IndexedDBService.get('meta', 'b')).toEqual({ v: 2 });
  });

  it('retries an operation that fails because the connection is closing', async () => {
    await IndexedDBService.set('meta', 'closing_token', { n: 2 });

    // Hard-close the live handle so the next op on it throws
    // InvalidStateError ("connection is closing"). run() must catch,
    // reopen, and retry once.
    const db = await internal.getDB();
    db.close();

    const result = await IndexedDBService.get('meta', 'closing_token');
    expect(result).toEqual({ n: 2 });
  });
});

/**
 * Sign-out clears every store. `meta` holds the random install id, and wiping
 * it made each sign-out/sign-in cycle arrive in the admin console as a brand
 * new install — the same overcount the development-build rows caused, by
 * another route. `createDemoSlice.ts` already states the rule this broke:
 * `meta` is deleted by key, never cleared wholesale, because it holds values
 * that have to survive.
 *
 * The id is a random UUID with no relationship to the student (see
 * services/identity/installId.ts), so keeping it across a sign-out retains
 * nothing about the person who signed out.
 */
describe('IndexedDBService.clearAll', () => {
  it('keeps the install id so a sign-out is not a new install', async () => {
    await IndexedDBService.set('meta', INSTALL_ID_KEY, 'install-abc');
    await IndexedDBService.set('meta', 'reis_user_params', { name: 'student' });
    await IndexedDBService.set('exams', 'reis_exams', []);

    await IndexedDBService.clearAll();

    expect(await IndexedDBService.get('meta', INSTALL_ID_KEY)).toBe('install-abc');
    expect(await IndexedDBService.get('meta', 'reis_user_params')).toBeUndefined();
    expect(await IndexedDBService.get('exams', 'reis_exams')).toBeUndefined();
  });

  it('is a no-op for the install id when there is not one yet', async () => {
    await IndexedDBService.delete('meta', INSTALL_ID_KEY);

    await IndexedDBService.clearAll();

    expect(await IndexedDBService.get('meta', INSTALL_ID_KEY)).toBeUndefined();
  });

  // The store-rating history is per install too (days used, files read, the
  // last ask; no student data). Wiping it on sign-out restarted the 120-day
  // break, so signing out and back in could bring the dialog back early.
  it('keeps the store-rating history so a sign-out does not reset the 120-day break', async () => {
    const history = {
      firstDay: '2026-11-01',
      lastDay: '2026-11-15',
      daysUsed: 6,
      lastAskedDay: '2026-11-15',
    };
    await IndexedDBService.set('meta', STORE_REVIEW_KEY, history);
    await IndexedDBService.set('meta', 'reis_user_params', { name: 'student' });

    await IndexedDBService.clearAll();

    expect(await IndexedDBService.get('meta', STORE_REVIEW_KEY)).toEqual(history);
    expect(await IndexedDBService.get('meta', 'reis_user_params')).toBeUndefined();
  });

  it('keeps how often the critical-update pop-up appeared, so signing out does not reset its limit', async () => {
    const log = { minVersion: '5.7.0', shown: 2, lastDay: '2026-11-22' };
    await IndexedDBService.set('meta', CRITICAL_POPUP_KEY, log);
    await IndexedDBService.clearAll();
    expect(await IndexedDBService.get('meta', CRITICAL_POPUP_KEY)).toEqual(log);
  });

  it('keeps a paid supporter badge: on Android the device is the only record of it', async () => {
    await IndexedDBService.set('meta', SUPPORTER_UNTIL_KEY, '2027-01-01T10:00:00.000Z');
    await IndexedDBService.clearAll();
    expect(await IndexedDBService.get('meta', SUPPORTER_UNTIL_KEY)).toBe(
      '2027-01-01T10:00:00.000Z'
    );
  });

  it('keeps which Play purchases were already granted, so none is granted twice', async () => {
    await IndexedDBService.set('meta', SUPPORT_GRANTED_KEY, ['tok-1']);
    await IndexedDBService.clearAll();
    expect(await IndexedDBService.get('meta', SUPPORT_GRANTED_KEY)).toEqual(['tok-1']);
  });

  it("keeps the support rows' log, so signing out does not buy four more asks", async () => {
    const log = { since: '2026-12-02', asks: 4, window: '2026-10' };
    await IndexedDBService.set('meta', SUPPORT_APPEAL_KEY, log);
    await IndexedDBService.clearAll();
    expect(await IndexedDBService.get('meta', SUPPORT_APPEAL_KEY)).toEqual(log);
  });
});
