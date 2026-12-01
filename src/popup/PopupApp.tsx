import { useState } from 'react';
import { translate } from '../i18n/translate';
import { SCHOOL_PROFILES } from '../utils/schoolProfiles';
import type { SchoolId } from '../utils/schoolProfiles';
import type { PopupBrowser } from './popupBrowser';
import { isSchoolOn, popupView } from './popupView';
import type { PopupFacts } from './popupView';

const SCHOOL_IDS = Object.keys(SCHOOL_PROFILES) as SchoolId[];

interface Props {
  /** Read before the first render and again on every permission change (startPopup.tsx). */
  facts: PopupFacts;
  browser: PopupBrowser;
  /** `cz` or `en`: the popup has no store, so it speaks the browser's language. */
  language: 'cz' | 'en';
  logoUrl: string;
}

/**
 * The toolbar popup (spec 2026-12-01, Q23): "Otevřít reIS v IS", and the school
 * picker when reIS does not know the school. Extension only: the phone has no
 * toolbar (src/test/guards/popupIsExtensionOnly.test.ts).
 */
export function PopupApp({ facts, browser, language, logoUrl }: Props) {
  const t = (key: string, params?: Record<string, string>) =>
    translate(language, `popup.${key}`, params);
  const [picked, setPicked] = useState<SchoolId | null>(null);

  const view = popupView(facts);
  const picking = view.kind === 'pick' || picked !== null;
  const school = picked ?? (view.kind === 'open' ? view.school : view.preselected);
  const on = isSchoolOn(school, facts.grantedOrigins);
  const profile = SCHOOL_PROFILES[school];

  const open = () => {
    browser.count('popup_open_is', school);
    browser.openIs(school);
  };
  // The prompt first, inside the click, and nothing after it (popupBrowser.ts).
  const enable = () => void browser.requestHost(school);

  return (
    <main className="flex w-72 flex-col gap-3 bg-base-100 p-4 text-base-content">
      <header className="flex items-center gap-2">
        <img src={logoUrl} alt="" className="h-7 w-7" />
        <div className="flex flex-col leading-tight">
          <span className="font-semibold">reIS</span>
          {!picking && <span className="text-sm text-base-content/70">{profile.name}</span>}
        </div>
      </header>

      {picking && (
        <label className="flex flex-col gap-1">
          <span className="text-sm text-base-content/70">{t('yourSchool')}</span>
          <select
            className="select select-bordered select-sm w-full"
            value={school}
            onChange={(e) => setPicked(e.target.value as SchoolId)}
          >
            {SCHOOL_IDS.map((id) => (
              <option key={id} value={id}>
                {SCHOOL_PROFILES[id].name}
              </option>
            ))}
          </select>
        </label>
      )}

      {on ? (
        <button type="button" className="btn btn-primary btn-sm w-full" onClick={open}>
          {t('open')}
        </button>
      ) : (
        <>
          <button type="button" className="btn btn-primary btn-sm w-full" onClick={enable}>
            {t('enable', { school: profile.name })}
          </button>
          <p className="text-xs text-base-content/70">{t('enableHint', { host: profile.host })}</p>
        </>
      )}

      {!picking && (
        <button
          type="button"
          className="btn btn-ghost btn-xs self-start"
          onClick={() => setPicked(school)}
        >
          {t('otherSchool')}
        </button>
      )}
    </main>
  );
}
