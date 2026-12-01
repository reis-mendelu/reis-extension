// The toolbar popup in the dev webapp, for verify:ui (src/popup). The real
// popup asks the browser for its facts; here a stub answers from the URL:
//   /popup.html?state=known|picker|enable|other-school&theme=light|dark&lang=cz|en
import '@/utils/installSchoolMendelu';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-ext-600.css';
import '@/index.css';
import type { PopupBrowser } from '@/popup/popupBrowser';
import type { PopupFacts } from '@/popup/popupView';
import { popupTheme, startPopup } from '@/popup/startPopup';
import { IndexedDBService } from '@/services/storage/IndexedDBService';

// For verify:ui only: it seeds the app's IndexedDB before it measures and
// refuses a page without one. The popup reads none of it.
void IndexedDBService.get('meta', 'reis_theme');

const params = new URLSearchParams(location.search);
const VSE = 'https://insis.vse.cz/*';
const STATES: Record<string, PopupFacts> = {
  // A MENDELU student away from IS: reIS knows the school.
  known: { tabUrl: 'https://www.google.com/', grantedOrigins: [], seenSchool: 'mendelu' },
  // Nothing known: the picker, on MENDELU.
  picker: { tabUrl: 'https://www.google.com/', grantedOrigins: [], seenSchool: null },
  // On InSIS before switching reIS on there: preselected from the tab.
  enable: { tabUrl: 'https://insis.vse.cz/auth/', grantedOrigins: [], seenSchool: null },
  // After the grant, at VŠE.
  'other-school': { tabUrl: null, grantedOrigins: [VSE], seenSchool: 'vse' },
};
const facts = STATES[params.get('state') ?? 'known'] ?? STATES.known!;

const stub: PopupBrowser = {
  facts: async () => facts,
  onPermissionsChange: () => {},
  openIs: (school) => console.info('[popup stub] openIs', school),
  requestHost: async (school) => {
    console.info('[popup stub] requestHost', school);
    return false;
  },
  count: (signal, school) => console.info('[popup stub] count', signal, school),
};

const theme = params.get('theme');
document.documentElement.dataset.theme = popupTheme(
  theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
);
// `?lang=` takes the app's codes (`cz`, `en`), not a browser locale.
const language = params.get('lang') === 'en' ? 'en' : 'cz';

void startPopup(document.getElementById('root')!, stub, { language, logoUrl: '/reIS_logo.svg' });
