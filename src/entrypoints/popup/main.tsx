// FIRST: the popup is outside any school's page, so it is MENDELU
// (utils/installSchoolMendelu.ts); its counters name their school explicitly.
import '@/utils/installSchoolMendelu';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-ext-600.css';
import '@/index.css';
import { extensionPopupBrowser } from '@/popup/popupBrowser';
import { popupLanguage, popupTheme, startPopup } from '@/popup/startPopup';

// The toolbar popup: its own small page, not the app (spec 2026-12-01, section 2).
document.documentElement.dataset.theme = popupTheme(
  window.matchMedia('(prefers-color-scheme: dark)').matches
);
const language = popupLanguage(navigator.language);
document.documentElement.lang = language === 'cz' ? 'cs' : 'en';

void startPopup(document.getElementById('root')!, extensionPopupBrowser, {
  language,
  logoUrl: '/reIS_logo.svg',
});
