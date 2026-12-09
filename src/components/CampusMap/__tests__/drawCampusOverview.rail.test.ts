import { describe, it, expect, vi, afterEach } from 'vitest';
import L from 'leaflet';
import { useAppStore } from '../../../store/useAppStore';
import { drawCampusOverview } from '../drawCampusOverview';
import type { CanvasRefs } from '../useCanvasRefs';
import { ensureReisPanes } from '../mapPanes';

/**
 * A place chosen on the tablet (a whole building as an event's venue, #845, or
 * a landmark) lands in the middle of the map the rail leaves visible, as an
 * event already did. It was centred on the full canvas, half under the rail.
 */
function setup(width: number) {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: 800, configurable: true });
  document.body.appendChild(el);
  const map = L.map(el, { zoomControl: false }).setView([49.21, 16.61], 16);
  ensureReisPanes(map);
  const panBy = vi.spyOn(map, 'panBy');
  const refs = {
    planBoundsRef: { current: null },
    buildingPolysRef: { current: new Map() },
    exitHandlerRef: { current: null },
    keepViewRef: { current: false },
    railRef: { current: { width: 340, open: true } },
    draftCoordRef: { current: null },
  } as unknown as CanvasRefs;
  return { map, panBy, refs };
}

const draw = (map: L.Map, refs: CanvasRefs, isPhone: boolean) =>
  drawCampusOverview({
    map,
    layer: L.layerGroup().addTo(map),
    select: {
      ...useAppStore.getState(),
      mapSelection: { kind: 'poi', poi: { id: -1, name: 'Budova Q' }, coord: [16.6136, 49.2096] },
    } as never,
    refs,
    isPhone,
    focusTarget: 'campus',
    cameFromMapTap: false,
  });

afterEach(() => {
  document.body.innerHTML = '';
});

describe('a chosen place clears the tablet rail', () => {
  it('shifts east by half the rail on a tablet', () => {
    const { map, panBy, refs } = setup(1112);
    draw(map, refs, true);
    expect(panBy).toHaveBeenCalledWith([170, 0], { animate: false });
  });

  it('does not move on a phone, where there is no rail', () => {
    const { map, panBy, refs } = setup(390);
    draw(map, refs, true);
    expect(panBy).not.toHaveBeenCalled();
  });

  it('does not move in the extension, which floats its own panel', () => {
    const { map, panBy, refs } = setup(1400);
    draw(map, refs, false);
    expect(panBy).not.toHaveBeenCalled();
  });
});
