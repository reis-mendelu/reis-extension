import { App as CapApp } from '@capacitor/app';
import { useAppStore } from '../store/useAppStore';
import { loadSupport, recoverSupportPurchases } from './support';

/**
 * Podpořit reIS at boot and on every return to the app. Installed by
 * capacitor/startApp.ts BEFORE the demo return: App Review buys in the demo,
 * and an Android purchase approved while the app was away must be consumed
 * before Play's three-day refund there too.
 *
 * On resume: products that did not load at boot (offline, the store slow to
 * answer) get another chance, so the chip is not gone for the session; once
 * they are in, a payment approved while reIS was away shows (iOS: the Apple
 * ID's history, Ask to Buy; Android: granted once, then consumed).
 *
 * Its own listener, imported by startApp only, so @capacitor/app stays out of
 * the shared support code the sheet imports.
 */
export function installSupport(): void {
  void loadSupport();
  void CapApp.addListener('resume', () => {
    if (!useAppStore.getState().supportProducts.length) void loadSupport();
    else void recoverSupportPurchases();
  });
}
