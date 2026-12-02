import { loadSupport } from '../src/mobile/support';

/**
 * Podpořit reIS on the dev webapp. With `?support=stub` (or `?support=restore`)
 * the DEV-only stub store in src/mobile/purchasesDevStub.ts answers, so the
 * Profil chip and the sheet render for verify-ui. Without the flag there is no
 * store in a browser and this only reads the kept badge, which is nothing.
 */
void loadSupport();
