import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { PopupBrowser } from './popupBrowser';
import { PopupApp } from './PopupApp';
import { popupView } from './popupView';

/**
 * Reads what the popup needs from the browser, counts the popup once, and
 * renders it; again whenever a host is granted or revoked while it is open
 * (in Firefox the popup can outlive the prompt).
 */
export async function startPopup(
  element: HTMLElement,
  browser: PopupBrowser,
  options: { language: 'cz' | 'en'; logoUrl: string }
): Promise<void> {
  const root = createRoot(element);
  // Permission events can come in a burst; a slower read must not paint over
  // a newer one.
  let latest = 0;
  const render = async () => {
    const mine = ++latest;
    const facts = await browser.facts();
    if (mine !== latest) return facts;
    root.render(
      <StrictMode>
        <PopupApp facts={facts} browser={browser} {...options} />
      </StrictMode>
    );
    return facts;
  };
  const view = popupView(await render());
  browser.count('screen_popup', view.kind === 'open' ? view.school : view.preselected);
  browser.onPermissionsChange(() => void render());
}

/** `cz` for a Czech or Slovak browser (Q22: no Slovak UI), English otherwise. */
export function popupLanguage(locale: string | undefined): 'cz' | 'en' {
  return /^(cs|sk)\b/i.test(locale ?? '') ? 'cz' : 'en';
}

/** The app's two DaisyUI themes, by the system's colour scheme. */
export function popupTheme(prefersDark: boolean): 'mendelu' | 'mendelu-dark' {
  return prefersDark ? 'mendelu-dark' : 'mendelu';
}
