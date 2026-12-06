import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * On a PHONE the campus events are a page of their own, not a sheet over the
 * map (RE-002, Elijah, 6 December 2026).
 *
 * The sheet had to be dragged up over the map and back, the floating BottomNav
 * covered its first rows, and a poster (RE-007) made the card too tall to
 * handle in it. At 390 points the map and the list cannot usefully share the
 * screen, so they take turns: an "Akce" button with this week's count over the
 * map, a full-screen overview behind it (mockup m3), and each event full
 * screen (m2/m7) with Back to the overview.
 *
 * Both halves are pinned here. The iPad's rail and the extension's side panel
 * KEEP the list next to the map, because there is room for both and that is
 * what works there ("on the iPad it works really good, on the Chrome it looks
 * really good" — Dominik). A later "let's reuse the phone page everywhere", or
 * putting the list back in the phone's sheet, is exactly how this regresses.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('phone events placement', () => {
  it('the phone map mounts the button and the page, beside the sheet, not in the rail', () => {
    const screen = read('components/mobile/screens/MapScreen.tsx');
    const phoneBranch = screen.slice(screen.indexOf('<MapRail />'));
    expect(phoneBranch).toContain('<MapEventsButton />');
    expect(phoneBranch).toContain('<MapEventsScreen />');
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

  it('the page is phone-only: nothing in the rail or the extension imports it', () => {
    for (const file of [
      'components/mobile/screens/map/MapRail.tsx',
      'components/CampusMap/MapSidePanel.tsx',
      'components/CampusMap/CampusMapView.tsx',
    ]) {
      expect(read(file)).not.toContain('MapEventsScreen');
    }
  });

  it('the iPad rail keeps the list next to the map', () => {
    const rail = read('components/mobile/screens/map/MapRail.tsx');
    expect(rail).toContain('<MapPanelBody');
    expect(rail).not.toContain('events={false}');
  });

  it('the extension keeps the list in its side panel', () => {
    expect(read('components/CampusMap/MapSidePanel.tsx')).toContain('<MapEventsSection />');
  });

  // The phone-only half, by file: the page and its button, the panel body's
  // `events` switch the sheet turns off, and the sheet header whose Back now
  // reads "Mapa" because there is no list in the sheet to go back to.
  it.each([
    'components/mobile/screens/map/MapEventsScreen.tsx',
    'components/mobile/screens/map/MapPanelBody.tsx',
    'components/mobile/screens/map/MapSheetHeader.tsx',
    // The nav steps aside for the page: a full screen has its own way out.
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
