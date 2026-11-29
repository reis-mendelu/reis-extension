import { useTranslation } from '../../../../hooks/useTranslation';
import { useStudyAids } from '../../../../hooks/useStudyAids';
import { trackFeatureSignal } from '../../../../api/featureUsage';
import { openExternal } from '../../../../mobile/openExternal';
import { logError } from '../../../../utils/reportError';
import { NavRow } from '../../primitives/NavRow';
import { studyAidsIcon } from '../../../StudyAids/studyAidsIcon';
import type { StudyAidsEntry } from '../../../../data/studyAids';

/**
 * "Your programme's Discord" in Profil: the phone's half of the extension's
 * profile-popup link (`Sidebar/Profile/CommunityLinks`). It lived under Předměty
 * until 2026-11-29; only informatics students use Discord, so it moved to the
 * profile. One NavRow that leaves the app per link, the sublabel saying what is
 * behind it. Renders nothing for a student whose programme has no server.
 *
 * `openExternal` rather than a `target="_blank"` link: a third-party host goes
 * to the real browser view, never the IS WebView, and a Discord invite goes to
 * the Discord app (`HAS_OWN_APP`). A tap is counted on the install under the
 * link's own label, once per app session (the database keeps one row per
 * install per day).
 */
export function CommunityRows() {
  const { t } = useTranslation();
  const links = useStudyAids('profile');
  if (links.length === 0) return null;

  const open = (link: StudyAidsEntry) => {
    void trackFeatureSignal(link.clickSignal);
    // Caught rather than voided: in demo mode it rejects with DemoModeError, and
    // logError is what turns that into the demo toast.
    openExternal(link.url).catch((e: unknown) => logError('ProfileScreen.openCommunity', e));
  };

  return (
    <>
      {links.map((link) => (
        <NavRow
          key={link.id}
          icon={studyAidsIcon(link.icon)}
          label={t(link.labelKey)}
          sublabel={t(link.hintKey)}
          external
          onClick={() => open(link)}
        />
      ))}
    </>
  );
}
