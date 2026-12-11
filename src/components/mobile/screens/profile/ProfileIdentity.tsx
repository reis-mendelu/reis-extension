import { User } from 'lucide-react';
import { useAppStore } from '../../../../store/useAppStore';
import { usePersonPhoto } from '../../../../hooks/data/usePersonPhoto';
import { useTranslation } from '../../../../hooks/useTranslation';
import { personInitials } from '../../../../utils/mobile/personInitials';
import { useLongPress } from '../../../../hooks/ui/useLongPress';
import { SupportChip, SupporterHeart } from './SupportChip';

// Holding the photo drew a SQUARE around the round avatar (Dominik,
// 2026-12-11): WebKit's tap highlight and focus outline, and the image's own
// preview, follow the box, not the crop. None of the three here; keyboard
// focus gets a ring, which is a shadow and so follows rounded-full.
const AVATAR =
  'flex h-11 w-11 flex-shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-base-200 font-display text-base font-bold text-[var(--tone-primary)] outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-primary/50';

function Initials({ name }: { name: string }) {
  return name ? <>{personInitials(name)}</> : <User size={18} />;
}

/**
 * Who the Profile tab belongs to: the student's own photo, name and ID, in a
 * full-width block under the header.
 */
export function ProfileIdentity() {
  const { t } = useTranslation();
  const fullName = useAppStore((s) => s.fullName);
  const studentId = useAppStore((s) => s.studentId);
  const pushSheet = useAppStore((s) => s.pushSheet);
  const openSocietyAdmin = useAppStore((s) => s.openSocietyAdmin);
  const isReisAdmin = useAppStore((s) => s.adminRole === 'reis_admin');
  // The hidden door into the admin console: hold your name (spec 2026-10-08).
  const hold = useLongPress(openSocietyAdmin);
  // `studentId` is IS's "Identifikační číslo uživatele", the same id space
  // `foto.pl` takes for everyone else, so the existing authenticated fetch
  // covers the student's own face with no new endpoint.
  const photo = usePersonPhoto(studentId);

  const name = fullName ?? '';
  const face = (alt: string) =>
    photo ? (
      <img
        src={photo}
        alt={alt}
        draggable={false}
        className="pointer-events-none h-full w-full select-none rounded-full object-cover [-webkit-touch-callout:none]"
      />
    ) : null;

  const avatar = () => {
    // A reIS admin's avatar, photo or initials, opens "Zobrazit jako" on the
    // sheet stack (decision #16, 2026-11-28). It costs them the lightbox on
    // their own face: the persona list is what they come to the avatar for.
    if (isReisAdmin)
      return (
        <button
          type="button"
          aria-label={t('impersonation.personas.title')}
          onClick={() => pushSheet({ kind: 'personas' })}
          className={AVATAR}
        >
          {face('') ?? <Initials name={name} />}
        </button>
      );
    // Tapping the photo opens the same lightbox a classmate's photo does,
    // through the sheet stack, so Android's back closes it and leaves this tab
    // as it was. A button only once there is a photo — PersonSheet's rule:
    // initials blown up to full screen are nothing to look at. Not even a
    // disabled one: a screen reader still announces that. Initials stay as the
    // fallback while it loads or when there is no picture.
    if (photo && studentId)
      return (
        <button
          type="button"
          aria-label={t('mobile.sheet.enlargePhoto')}
          onClick={() => pushSheet({ kind: 'personPhoto', personId: studentId, name })}
          className={AVATAR}
        >
          {face(name)}
        </button>
      );
    return (
      <div className={AVATAR}>
        <Initials name={name} />
      </div>
    );
  };

  return (
    <div className="flex-shrink-0">
      <div className="flex items-center gap-3 px-4 pb-3 pt-1">
        {/* Podpořit reIS: a small heart on the avatar while the badge is valid. */}
        <span className="relative flex-shrink-0">
          {avatar()}
          <SupporterHeart />
        </span>
        {/* No close button: this is a tab, not a sheet — the nav is how you
            leave.

            The name WRAPS rather than truncating. At 320px "Marie Anna
            Nováková-Svobodová" needs 287px in a 232px slot, and losing
            "-Svobodová" is worse than a second line — it is the half that
            tells two siblings apart. */}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {/* The hold is on the NAME only: the ID below keeps its own
              long-press, which copies the number. */}
          <span
            data-testid="profile-identity-name"
            {...hold}
            className="select-none font-display text-lg font-bold leading-tight tracking-tight [-webkit-touch-callout:none]"
          >
            {name}
          </span>
          {/* The student ID and nothing else under the name. This row used to
              carry the study plan's title ("B-F prez - ZS 2025/2026", or a
              literal "Study Plan" when `extractPlanTitle` found no heading) —
              a fact about the plan, which the Předměty tab already owns.
              The ID is the number every office, form and exam sheet asks for.
              `select-all` so a long-press copies the whole number rather than
              a fragment of it. */}
          {/* Podpořit reIS sits on this line, beside the ID, so Profil gets no
              new row. It wraps under the ID only at 320 px with a badge. */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {studentId && (
              <span className="select-all text-sm tabular-nums text-base-content/60">
                ID {studentId}
              </span>
            )}
            <SupportChip />
          </div>
        </div>
      </div>
    </div>
  );
}
