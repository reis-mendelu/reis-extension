import { Building2 } from 'lucide-react';
import type { CampusBuilding } from './eventBuilding';

/**
 * The composer's "celá budova" results, above the halls: a society that knows
 * the event is all over budova Q, and not in which room, picks the building.
 * Split out of ComposerVenueSearch to keep that file in budget.
 */
export function ComposerBuildingHits({
  buildings,
  className,
  onSelect,
  t,
}: {
  buildings: readonly CampusBuilding[];
  className: string;
  onSelect: (sel: { code: string; name: string; coord: [number, number]; building: true }) => void;
  t: (k: string) => string;
}) {
  return buildings.map((b) => (
    <button
      key={`building-${b.code}`}
      type="button"
      className={className}
      onClick={() => onSelect({ code: b.code, name: b.label, coord: b.coord, building: true })}
    >
      <Building2 size={13} className="shrink-0 opacity-60" />
      <span className="font-semibold">{b.label}</span>
      <span className="truncate text-[11px] text-base-content/50">{t('map.wholeBuilding')}</span>
    </button>
  ));
}
