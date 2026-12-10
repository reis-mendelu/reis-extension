import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import { roomLabel } from './mapHelpers';
import { trackFeatureSignal } from '../../api/featureUsage';

export function RoomSearch() {
  const { t } = useTranslation();
  const query = useAppStore((s) => s.mapSearchQuery);
  const results = useAppStore((s) => s.mapSearchResults);
  const setQuery = useAppStore((s) => s.setMapSearchQuery);
  const focusRoomByCode = useAppStore((s) => s.focusRoomByCode);
  const focusPoiById = useAppStore((s) => s.focusPoiById);
  const focusLandmarkById = useAppStore((s) => s.focusLandmarkById);
  const focusSocietyPin = useAppStore((s) => s.focusSocietyPin);

  return (
    <div className="relative w-64">
      <input
        className="input input-sm input-bordered w-full"
        value={query}
        placeholder={t('map.searchPlaceholder')}
        onChange={(e) => setQuery(e.target.value)}
      />
      {results.length > 0 && (
        <ul className="absolute z-[1000] mt-1 w-full bg-base-100 border border-base-300 rounded-lg shadow-md max-h-64 overflow-auto">
          {results.map((m, i) => {
            const label =
              m.kind === 'poi'
                ? m.poi.name
                : m.kind === 'roomRef'
                  ? roomLabel(m.entry.name, m.entry.code, m.entry.nickname)
                  : m.kind === 'landmark'
                    ? m.landmark.name
                    : m.kind === 'placedRoom'
                      ? m.display
                      : m.kind === 'societyPin'
                        ? m.pin.title
                        : '';
            return (
              <li key={i}>
                <button
                  className="w-full text-left px-3 py-1.5 hover:bg-base-200 text-sm"
                  onClick={() => {
                    // The map's own search landed on a room (spec 2026-12-10).
                    if (m.kind === 'roomRef' || m.kind === 'placedRoom')
                      void trackFeatureSignal('map_room_searched');
                    if (m.kind === 'poi') focusPoiById(m.poi.id);
                    else if (m.kind === 'roomRef') focusRoomByCode(m.entry.code);
                    else if (m.kind === 'landmark') focusLandmarkById(m.landmark.id);
                    else if (m.kind === 'placedRoom') focusRoomByCode(m.label);
                    else if (m.kind === 'societyPin') focusSocietyPin(m.pin);
                    setQuery('');
                  }}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
