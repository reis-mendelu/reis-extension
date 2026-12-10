import type L from 'leaflet';
import { sheetClearancePanPx } from '../../utils/mapSheetClearance';

/**
 * Whatever covers the bottom of the phone's map: the sheet, or the event card
 * and the Akce panel (`data-map-cover`). The highest one if several are up.
 */
function mapCover(): Element | null {
  const covers = [...document.querySelectorAll('[data-testid="map-sheet"], [data-map-cover]')];
  if (covers.length < 2) return covers[0] ?? null;
  return covers.reduce((a, b) =>
    b.getBoundingClientRect().top < a.getBoundingClientRect().top ? b : a
  );
}

/**
 * On a phone, move a just-focused pin out from behind the map sheet.
 *
 * The phone's `railOffsetPx`: Leaflet centres on its whole container, and the
 * sheet is drawn over the bottom of it, so a list or notification tap put the
 * pin under the event card the same tap opened (390×844: pin 422, card top 373).
 *
 * Measured after two frames, not at the camera move. The card and the camera
 * answer the same store update, and the sheet only resizes to hug the card on
 * the render AFTER its own effect has set the detent — at the moment of the
 * move it is still the height it had before. Reading it from the DOM rather
 * than predicting it for the same reason the route fit does: a sheet that hugs
 * its content has no height anyone could compute ahead of layout.
 *
 * A no-op where there is no sheet: the tablet has the rail instead (already
 * handled by `railOffsetPx`) and the desktop tree has neither.
 *
 * `afterMs`: a tap on a pin the student can already see. Its sheet rises from
 * the peek over a 300ms height transition, so two frames in it is still low and
 * every pin reads as clear. `onlyIfCovered`: then leave the map alone unless
 * the risen sheet actually covers the pin — the map does not jump under a
 * finger that tapped something in plain view.
 */
export function panPinClearOfSheet(
  map: L.Map,
  pin: L.LatLngExpression,
  {
    afterMs = 0,
    onlyIfCovered = false,
    stillWanted = () => true,
  }: {
    afterMs?: number;
    onlyIfCovered?: boolean;
    /** Asked when the pan runs: false (another pin was tapped meanwhile) skips it. */
    stillWanted?: () => boolean;
  } = {}
): void {
  // Two frames is long enough for the map to be torn down under us — switching
  // to the map tab mounts it, and a remount replaces the instance — and a
  // removed map throws on the first projection (`_leaflet_pos` of a pane that
  // is gone). Seen in the browser on the calendar and notification arrivals.
  let removed = false;
  const onUnload = () => {
    removed = true;
  };
  map.once('unload', onUnload);
  const run = () => {
    map.off('unload', onUnload);
    if (removed || !stillWanted()) return;
    const sheet = mapCover();
    if (!sheet) return;
    const container = map.getContainer();
    const origin = container.getBoundingClientRect().top;
    const search = container.parentElement?.querySelector('label');
    const topChrome = search ? search.getBoundingClientRect().bottom - origin : 0;
    const sheetTop = sheet.getBoundingClientRect().top - origin;
    const pinY = map.latLngToContainerPoint(pin).y;
    // A pin's face reaches ~20px below its point once chosen (and its name more).
    if (onlyIfCovered && pinY + 36 < sheetTop) return;
    const dy = sheetClearancePanPx(pinY, topChrome, sheetTop);
    if (dy) map.panBy([0, dy], { animate: false });
  };
  if (afterMs > 0) setTimeout(run, afterMs);
  else requestAnimationFrame(() => requestAnimationFrame(run));
}

/**
 * Fits `box` into the strip of map a phone actually shows: below the search
 * bar, above the sheet. Measured once the sheet has settled (its height
 * animates for 300 ms), because a card that hugs its content — the library's
 * six rooms — can take most of the screen, and a fit that ignored it put the
 * rooms under the search bar at a zoom too far out to read.
 */
export function fitAboveSheet(
  map: L.Map,
  box: L.LatLngBounds,
  maxZoom: number,
  /** Asked when the fit runs: false (the student went elsewhere meanwhile) skips it. */
  stillWanted: () => boolean = () => true
): void {
  let removed = false;
  const onUnload = () => {
    removed = true;
  };
  map.once('unload', onUnload);
  setTimeout(() => {
    map.off('unload', onUnload);
    if (removed || !stillWanted()) return;
    const sheet = mapCover();
    const container = map.getContainer();
    const origin = container.getBoundingClientRect().top;
    const search = container.parentElement?.querySelector('label');
    const top = search ? search.getBoundingClientRect().bottom - origin + 12 : 72;
    const bottom = sheet
      ? container.clientHeight - (sheet.getBoundingClientRect().top - origin) + 12
      : 32;
    map.fitBounds(box, {
      maxZoom,
      paddingTopLeft: [24, top],
      paddingBottomRight: [24, Math.max(bottom, 32)],
      animate: false,
    });
  }, 350);
}
