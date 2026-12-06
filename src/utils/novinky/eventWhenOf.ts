import type { SpolekNotification } from '../../services/spolky/types';
import type { EventWhenInput } from '../../components/CampusMap/eventWhen';

/**
 * A Novinky row's day, end and time, or null for a row that is not a dated
 * event (an IS notice, or a cache written before startsAt). Shared by the row
 * (NotificationItem) and its system notification (pushText), so the two say
 * the same thing.
 */
export function eventWhenOf(n: SpolekNotification): EventWhenInput | null {
  if (!n.startsAt || n.source === 'is') return null;
  // A cache written before endDate was fetched still knows the end: it is the
  // expiry (end_date || date), and differs from the start only on a trip.
  const expiry = n.expiresAt?.slice(0, 10) ?? null;
  const endDate = n.endDate !== undefined ? n.endDate : expiry !== n.startsAt ? expiry : null;
  return { date: n.startsAt, endDate, time: n.time ?? null };
}

/** Where, as the row shows it: nothing for a place still to be announced. */
export function eventPlaceOf(n: SpolekNotification): string | null {
  return n.venueKind === 'tba' ? null : n.location?.trim() || null;
}
