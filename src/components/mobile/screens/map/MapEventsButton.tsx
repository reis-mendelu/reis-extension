import { CalendarDays } from 'lucide-react';
import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useMapEvents } from '../../../../hooks/useMapEvents';
import { weekSections } from '../../../CampusMap/eventHelpers';

/**
 * "Akce" over the phone's map, with how many are on in the next 7 days, where
 * the iPad's pill sits. It opens the Akce panel (MapEventsPanel).
 */
export function MapEventsButton() {
  const { t } = useTranslation();
  const events = useMapEvents();
  // The list, always: an event card left open would otherwise open the panel
  // on that event, and the list was one Back away.
  const open = () => {
    const s = useAppStore.getState();
    if (s.mapSelection?.kind === 'event') s.clearMapSelection();
    s.setMapEventExpanded(false);
    s.setMapEventsOpen(true);
  };
  const count = weekSections(events).find((s) => s.key === 'thisWeek')?.events.length ?? 0;
  return (
    <button
      type="button"
      data-testid="map-events-button"
      onClick={open}
      aria-label={t('mobile.map.eventsOpen', { count })}
      className="absolute right-4 top-[calc(5rem_+_var(--safe-top,0px))] z-[1000] flex h-11 items-center gap-2 rounded-2xl border border-base-content/10 bg-base-100 pl-2.5 pr-3.5 text-[14px] font-bold text-base-content shadow-drawer"
    >
      <CalendarDays size={18} className="text-[var(--tone-primary)]" aria-hidden />
      {t('mobile.map.tabEvents')}
      {count > 0 && (
        <span
          aria-hidden
          className="badge badge-primary badge-sm absolute -right-2 -top-2 min-w-5 border-2 border-base-100 font-extrabold"
        >
          {count}
        </span>
      )}
    </button>
  );
}
