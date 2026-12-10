import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * On a PHONE the campus events sit OVER the map, never in front of it
 * (Dominik, 9 December 2026, after a map walkthrough).
 *
 * History: they were first in the map's bottom sheet (dragged up and back,
 * the nav over its rows), then a full-screen page (RE-002, 6 December 2026)
 * that hid the map entirely, so the map stopped being the point. Now:
 *
 * - an event picked on the map, in Novinky or in the calendar is a CARD over
 *   the bottom of the map, swiping to the next event;
 * - "Akce" opens a tall PANEL over the map with the top of the map showing,
 *   and a row opens the event in that panel;
 * - Back steps out one level (mapEventsBack): card → map, event → list or
 *   card, list → map. Never card → list, which is what the page did.
 *
 * The iPad rail and the extension's side panel keep the list NEXT to the map,
 * where there is room for both, and get the same stepping as ‹ ›
 * (EventStepper). Pinned here, both halves, so neither a "reuse the phone
 * panel everywhere" nor a return to the full-screen page slips back in.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('phone events placement', () => {
  it('the phone map mounts the button, the card and the panel, not in the rail', () => {
    const screen = read('components/mobile/screens/MapScreen.tsx');
    const phoneBranch = screen.slice(screen.indexOf('<MapRail />'));
    expect(phoneBranch).toContain('<MapEventsButton />');
    expect(phoneBranch).toContain('<MapEventCard />');
    expect(phoneBranch).toContain('<MapEventsPanel />');
  });

  it('the panel leaves the top of the map showing, and a tap there closes it', () => {
    const panel = read('components/mobile/screens/map/MapEventsPanel.tsx');
    expect(panel).toMatch(/top-\[\d+%\]/);
    expect(panel).not.toMatch(/inset-0[^"]*bg-base-200/);
    expect(panel).toContain('data-testid="map-events-scrim"');
  });

  it('the card and the panel tell the map what covers it, so a pin is moved clear', () => {
    expect(read('components/mobile/screens/map/MapEventCard.tsx')).toContain('data-map-cover');
    expect(read('components/mobile/screens/map/MapEventsPanel.tsx')).toContain('data-map-cover');
    expect(read('components/CampusMap/sheetClearance.ts')).toContain('[data-map-cover]');
  });

  it('the phone sheet carries no events list and no event card', () => {
    const sheet = read('components/mobile/screens/map/MapSheet.tsx');
    expect(sheet).toContain('selectedEvent={null}');
    expect(sheet).toContain('events={false}');
    expect(read('components/mobile/screens/map/MapSheetPeek.tsx')).not.toMatch(
      /sortByDate|useVisibleMapEvents/
    );
  });

  it('an event selection does not move the phone sheet', () => {
    expect(read('components/mobile/screens/map/useMapCardDetent.ts')).not.toMatch(
      /CARD_KINDS = new Set<[^>]+>\(\[[^\]]*'event'/
    );
  });

  it('Android back steps through the map before leaving it', () => {
    expect(read('mobile/backButton.ts')).toContain("tab === 'map' && mapBack?.()");
  });

  it('the card and the panel are phone-only: the rail and the extension import neither', () => {
    for (const file of [
      'components/mobile/screens/map/MapRail.tsx',
      'components/CampusMap/MapSidePanel.tsx',
      'components/CampusMap/CampusMapView.tsx',
    ]) {
      expect(read(file)).not.toMatch(/MapEventCard|MapEventsPanel/);
    }
  });

  it('the iPad rail keeps the list next to the map, and steps with ‹ ›', () => {
    const rail = read('components/mobile/screens/map/MapRail.tsx');
    expect(rail).toContain('<MapPanelBody');
    expect(rail).not.toContain('events={false}');
    expect(read('components/mobile/screens/map/MapPanelBody.tsx')).toContain('<EventStepper');
  });

  it('the extension keeps the list in its side panel, and steps with ‹ ›', () => {
    expect(read('components/CampusMap/MapSidePanel.tsx')).toContain('<MapEventsSection />');
    expect(read('components/CampusMap/DetailPanel.tsx')).toContain('<EventStepper');
  });

  // The phone-only half, by file: the card, the panel, the swipe between
  // events, the button, the panel body's `events` switch the sheet turns off,
  // the sheet header whose Back reads "Mapa", and the nav that steps aside
  // for the panel.
  it.each([
    'components/mobile/screens/map/MapEventCard.tsx',
    'components/mobile/screens/map/MapEventsPanel.tsx',
    'components/mobile/screens/map/MapEventsButton.tsx',
    'components/mobile/screens/map/useEventSwipe.ts',
    'components/mobile/screens/map/MapPanelBody.tsx',
    'components/mobile/screens/map/MapSheetHeader.tsx',
    'components/mobile/screens/map/usePhoneEventsPage.ts',
    'components/mobile/nav/BottomNav.tsx',
  ])('%s belongs to the phone tree only', (file) => {
    expect(read(file).length).toBeGreaterThan(0);
    expect(read('components/CampusMap/CampusMapView.tsx')).not.toContain(
      file
        .split('/')
        .pop()!
        .replace(/\.tsx?$/, '')
    );
  });

  it('the sheet header falls back to "Mapa", where Back leads', () => {
    expect(read('components/mobile/screens/map/MapSheetHeader.tsx')).toContain("t('map.title')");
  });
});
