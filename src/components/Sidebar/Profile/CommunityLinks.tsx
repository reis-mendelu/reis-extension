import { ExternalLink } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useStudyAids } from '../../../hooks/useStudyAids';
import { trackFeatureSignal } from '../../../api/featureUsage';
import { studyAidsIcon } from '../../StudyAids/studyAidsIcon';

/**
 * "Your programme's Discord" in the profile popup: the extension's half of the
 * phone's Profil rows (`mobile/screens/profile/CommunityRows`). It lived under
 * Předměty until 2026-11-29; only informatics students use Discord, so it moved
 * to the profile, where a link for some students is not in everyone's way.
 *
 * A plain `target="_blank"` link, styled like the popup's other rows and no
 * louder. Shown only to the students whose faculty and programme the admin
 * console has picked (the link's `study_aids` row, matched on the device), and
 * nothing otherwise, so there is no empty slot.
 *
 * A tap is counted on the install under the link's own label, so whoever runs
 * the server can be told how many installs followed it, per day. The primary
 * click and a middle-click count, never a right-click (`auxclick` fires for the
 * right button too, which only opens the context menu).
 */
export function CommunityLinks({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const links = useStudyAids('profile');
  if (links.length === 0) return null;

  return (
    <div className={className}>
      {links.map((link) => {
        const Icon = studyAidsIcon(link.icon);
        return (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void trackFeatureSignal(link.clickSignal)}
            onAuxClick={(e) => {
              if (e.button === 1) void trackFeatureSignal(link.clickSignal);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-1 py-2 transition-colors hover:bg-base-200"
          >
            <Icon size={16} className="shrink-0 text-base-content/50" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs opacity-70">{t(link.labelKey)}</span>
              <span className="truncate text-xs text-base-content/70">{t(link.hintKey)}</span>
            </span>
            <ExternalLink size={14} className="shrink-0 text-base-content/50" />
          </a>
        );
      })}
    </div>
  );
}
