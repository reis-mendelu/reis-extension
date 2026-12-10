import type { BlockLesson } from '../../../../types/calendarTypes';
import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { routeSuggestionFor } from '../../../../utils/mobile/lessonActions';
import { CAMPUS_NAVIGATION_ENABLED } from '../../../../utils/routing/navigationEnabled';
import { libraryRoomOfBlock } from '../../../../mobile/library/libraryBlock';
import { openLibrary } from '../map/library/openLibrary';
import { trackFeatureSignal } from '../../../../api/featureUsage';

/**
 * What "show on map" does for a calendar row: the agenda's pin and the up-next
 * card's "Trasa →" both land here, so they cannot disagree.
 */
export function useShowLessonOnMap(): (lesson: BlockLesson) => void {
  const setMobileTab = useAppStore((s) => s.setMobileTab);
  const focusRoomByCode = useAppStore((s) => s.focusRoomByCode);
  const suggestRoute = useAppStore((s) => s.suggestRoute);
  const { language } = useTranslation();

  return (lesson) => {
    setMobileTab('map');
    // A library booking's room has no IS code to look up: its pin opens the
    // library card on that room instead.
    const libraryRoom = libraryRoomOfBlock(lesson);
    if (libraryRoom !== null) {
      openLibrary(libraryRoom);
      return;
    }
    // How the student got to the map (spec 2026-12-10): here, from a lesson
    // (a library booking above is not one). At the entry, not in
    // focusRoomByCode, which the map's own search calls too.
    void trackFeatureSignal('map_from_lesson');
    // The room exactly as IS printed it, campus and all: "ZFAC1 (Led)" is how
    // a room with no floor plan finds its campus (lookupRoomPlace); the room
    // lookup strips the bracket itself.
    focusRoomByCode(lesson.room, { from: 'lesson' });
    // The camera move alone was the whole of this handler, and it left the
    // student looking at the right room with no way to be walked to it: the
    // map's own button asks the timetable what is next TODAY, which on a
    // Thursday row is a different building. Handing the lesson over makes the
    // button offer this one. `null` for a room the map cannot place, so a
    // previous tap's lecture is not still on offer over a lesson that has none.
    // Not while navigation is parked: the pin only focuses the room.
    if (CAMPUS_NAVIGATION_ENABLED) suggestRoute(routeSuggestionFor(lesson, language));
  };
}
