import { Check, ChevronRight, Plus } from 'lucide-react';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useAppStore } from '../../../../store/useAppStore';
import type { CsaSport } from '../../../../data/csaSports';
import { sportLine } from './sportText';
import type { SportView } from './useSportView';

interface Props {
  sport: CsaSport;
  view: SportView;
  first?: boolean;
}

/**
 * One sport: its name opens the detail (9a); the button picks it (with the
 * credit when it brings one), removes a pick, or says IS already has it.
 */
export function SportRow({ sport, view, first }: Props) {
  const { t } = useTranslation();
  const add = useAppStore((s) => s.addSportPick);
  const remove = useAppStore((s) => s.removeSportPick);
  const openDetail = useAppStore((s) => s.openRegistrationSportDetail);
  const picked = view.sem.picks.includes(sport.code);
  const inArch = view.inArch(sport.code);
  const busy = view.resolving === sport.code;
  return (
    <div
      data-testid="sport-row"
      className={`flex min-h-14 items-center gap-2 py-1.5 pl-4 pr-3 ${first ? '' : 'border-t border-base-content/10'} ${
        picked ? 'bg-primary/10' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => openDetail(sport.code)}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-1 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-base-content">{sport.name}</span>
          <span className="block text-xs text-base-content/70">{sportLine(t, sport, view)}</span>
        </span>
        <ChevronRight size={16} className="flex-shrink-0 text-base-content/40" aria-hidden />
      </button>
      {inArch ? (
        <span className="inline-flex flex-shrink-0 items-center gap-1 text-xs font-medium text-base-content/80">
          <Check size={13} className="text-success" aria-hidden />
          {t('registration.registeredTitle')}
        </span>
      ) : picked && view.sending(sport.code) ? (
        <span className="flex-shrink-0 text-xs font-medium text-base-content/80">
          {t('registration.sendingTag')}
        </span>
      ) : picked ? (
        <button
          type="button"
          disabled={view.resolving !== null}
          onClick={() => remove(sport.code)}
          className="btn btn-ghost btn-sm min-h-11 flex-shrink-0 px-2 text-sm font-medium text-base-content/80"
        >
          {t('registration.remove')}
        </button>
      ) : (
        <button
          type="button"
          disabled={view.resolving !== null}
          onClick={() => void add(sport.code)}
          className="btn btn-outline btn-primary btn-sm min-h-11 flex-shrink-0 gap-1 px-3"
        >
          {busy ? (
            <span className="loading loading-spinner loading-xs" aria-hidden />
          ) : (
            <Plus size={16} aria-hidden />
          )}
          {t('registration.add')}
        </button>
      )}
    </div>
  );
}
