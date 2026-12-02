import { App as CapApp } from '@capacitor/app';
import { useAppStore } from '../store/useAppStore';
import { loadSupport, recoverSupportPurchases } from './support';
import { refreshSupportAppeal } from './supportAppeal';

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
 * Then Novinky's support rows (step 2): the launch row, the appeal and the
 * expiry notice, evaluated once the products and the badge are known, at
 * every start and resume (mobile/supportAppeal.ts). The demo never gets one.
 *
 * Its own listener, imported by startApp only, so @capacitor/app stays out of
 * the shared support code the sheet imports.
 */
export function installSupport(): void {
  void loadSupport().finally(() => void refreshSupportAppeal());
  void CapApp.addListener('resume', () => {
    const load = useAppStore.getState().supportProducts.length
      ? recoverSupportPurchases()
      : loadSupport();
    void load.finally(() => void refreshSupportAppeal());
  });
}
