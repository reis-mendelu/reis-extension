import { loadStoredToken, saveStoredToken } from '../platform/tokenStore';
import type { SessionDeps } from './ensureSession';
import { schoolOrigin } from '../utils/school';

/** The installed school's IS login page (the phone installs MENDELU). Read at call time. */
export const isLoginUrl = (): string => `${schoolOrigin()}/system/login.pl?lang=cz`;
/** The URL whose cookie jar holds the IS session. Read at call time. */
export const isCookieUrl = (): string => `${schoolOrigin()}/`;

/**
 * The `SessionDeps` that drive the IS login WebView on Capacitor.
 *
 * Shared by boot (`main.capacitor.ts`) and by re-login after a session lapses,
 * because two copies of this would drift — and the cookie-polling contract in
 * ensureSession only holds if `onPageLoaded` and `readCookies` come from the
 * same WebView that `openLogin` presented.
 *
 * The plugin import is lazy so the extension bundle never pulls in
 * `@capgo/capacitor-inappbrowser`: this module is reachable from
 * `useFileActions`, which ships in both builds.
 */
export async function buildInAppLoginDeps(): Promise<SessionDeps> {
  const { InAppBrowser } = await import('@capgo/capacitor-inappbrowser');
  return {
    // Through tokenStore, never platform.storage: the login flow is what WRITES
    // the credential, so a raw storage.set here would put a live UISAuth into
    // plaintext Preferences no matter how the read side is secured.
    // loadStoredToken throws on a missing/unreadable token; ensureSession wants
    // "is there one?", so the throw becomes undefined and it presents login.
    getStored: () => loadStoredToken().catch(() => undefined),
    save: (token) => saveStoredToken(token),
    openLogin: async () => {
      await InAppBrowser.openWebView({
        url: isLoginUrl(),
        title: 'Přihlášení do UIS',
        isPresentAfterPageLoad: true,
        // A UISAuth still in the jar would answer this login with the
        // dashboard, and the cookie poll would sign the student straight back
        // into an account they left. Sign-out cannot guarantee it is gone
        // (see mobile/signOut), so it is guaranteed here, the one place it
        // matters. The login only opens without a usable token, so nothing
        // dropped was going to be used.
        clearCookiesOnOpen: true,
      });
      // openWebView resolves in onPageFinished, the same event that presents
      // the dialog — so the login is on screen now, which is all the splash
      // was waiting to know. Android before 12 keeps every window of the app
      // hidden until the activity's own window draws, and the compat splash
      // (launchAutoHide: false) blocks that draw until hide(). Leaving the
      // hide to boot(), after login, kept the login itself invisible: Android
      // 10/11 sat on the splash forever. iOS presents the modal above the
      // splash, so it keeps boot()'s hide and the no-empty-frame guarantee.
      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.getPlatform() === 'android') {
        const { SplashScreen } = await import('@capacitor/splash-screen');
        await SplashScreen.hide();
      }
    },
    onPageLoaded: (cb) => InAppBrowser.addListener('browserPageLoaded', () => cb()),
    // Backing out of the login must reject rather than hang the caller.
    onDismissed: (cb) => InAppBrowser.addListener('closeEvent', () => cb()),
    readCookies: () =>
      InAppBrowser.getCookies({ url: isCookieUrl(), includeHttpOnly: true }) as Promise<
        Record<string, string>
      >,
    closeWebView: async () => {
      await InAppBrowser.close();
    },
  };
}
