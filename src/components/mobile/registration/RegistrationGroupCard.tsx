import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { GroupNeed } from '../../../services/registration/requirements';
import { NeedChip } from './RegistrationNeedsCard';
import { groupLabel, needSubline } from './needText';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';
import { ZameraniChooser } from './ZameraniChooser';
import type { useZameraniFilter } from './useZameraniFilter';

interface Props {
  need: GroupNeed;
  zam: ReturnType<typeof useZameraniFilter>;
}

/** One requirement group in Přidat, with "chybí N" (mockup 2a/2b). */
export function RegistrationGroupCard({ need, zam }: Props) {
  const { t } = useTranslation();
  const picks = useAppStore((s) => s.registration.picks);
  const arch = useAppStore((s) => s.registration.page?.arch ?? []);
  const add = useAppStore((s) => s.addRegistrationPick);
  const { group } = need;
  const hasZam = zam.groupHasZamerani(group.subjects);
  const choose = hasZam && zam.needsChoice;
  const shown = hasZam ? group.subjects.filter(zam.visible) : group.subjects;
  const taken = (code: string) =>
    picks.some((p) => p.code === code) || arch.some((a) => a.code === code);
  const remaining = shown.filter((s) => !taken(s.code));
  const sub = needSubline(need, t);
  // "Přidat zbývající N": when what is left is exactly what is still missing.
  const fillAll =
    !choose &&
    !need.coveredByCurrent &&
    need.unit === 'subjects' &&
    need.missing > 0 &&
    remaining.length === need.missing;

  return (
    <section
      data-testid="registration-group"
      className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100"
    >
      <div className="flex items-start gap-3 px-4 pb-2 pt-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-base-content">{groupLabel(need, t)}</h2>
          {sub && <p className="text-xs text-base-content/70">{sub}</p>}
          {hasZam && !choose && zam.pickedNames.length > 0 && (
            <p className="mt-0.5 text-xs text-base-content/70">
              {t('registration.yourZamerani', { names: zam.pickedNames.join(', ') })}
            </p>
          )}
        </div>
        {choose ? (
          <span className="text-sm font-semibold text-base-content/80">
            {t('registration.zameraniFirst')}
          </span>
        ) : (
          <NeedChip need={need} />
        )}
      </div>
      {choose ? (
        <ZameraniChooser
          zameranis={zam.zameranis}
          picks={zam.picks}
          minimum={zam.minimum}
          onToggle={zam.togglePick}
        />
      ) : (
        <>
          {shown.map((s, i) => (
            <RegistrationSubjectRow
              key={s.code}
              subject={s}
              tag={hasZam ? zam.labelOf(s.code) : null}
              first={i === 0}
            />
          ))}
          {fillAll && (
            <div className="border-t border-base-content/10 px-4 py-2.5">
              <button
                type="button"
                onClick={() => remaining.forEach((s) => add(s))}
                className="btn btn-primary btn-sm min-h-11 w-full"
              >
                {t('registration.addRemaining', { count: remaining.length })}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
