import { RoomPlaceNote } from './RoomPlaceNote';
import { useForRoomSelection } from './useForRoomSelection';
import { RoomDirectionsNote } from './RoomDirectionsNote';
import { useRoomDirections } from '../../../CampusMap/useRoomDirections';

/**
 * What the map sheet shows while it is closed: the room it was opened for.
 *
 * It used to name the next event ("Akce na kampusu" before that). The phone's
 * events moved to a page of their own behind the "Akce" button over the map
 * (MapEventCard, MapEventsPanel), so the sheet only appears when a room gives it
 * something to say, and this band says it.
 */
export function MapSheetPeek() {
  const forRoom = useForRoomSelection();
  const directions = useRoomDirections();
  // A lesson sent here for a room with no floor plan: say which, and where.
  if (forRoom) return <RoomPlaceNote />;
  // A room with directions: its floor and the way in.
  if (directions) return <RoomDirectionsNote />;
  return null;
}
