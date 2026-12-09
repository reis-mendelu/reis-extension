/**
 * Student Association (Spolek) integration types
 */

export interface SpolekNotification {
  id: string;
  associationId?: string; // 'supef' | 'au_frrms' | 'agro' | ...
  title: string;
  body: string;
  link?: string;
  createdAt: string; // ISO timestamp
  expiresAt: string; // ISO timestamp
  // The event's own start day (YYYY-MM-DD), which decides when it goes live.
  // Absent on academic rows and on caches written before it existed.
  startsAt?: string;
  /**
   * When and where, for the row's "St 9. 12. · 17:00 · Budova Q" line
   * (formatEventWhen). All optional: a cache written before they were fetched
   * has none, and the row then reads by its date alone.
   */
  endDate?: string | null;
  time?: string | null;
  location?: string | null;
  venueKind?: string | null;
  priority: 'normal' | 'high';
  /** Restricted to the society's own people (utils/eventAudience). Absent on old caches: public. */
  subscribersOnly?: boolean;
  /**
   * 'is' = a notice from the student's own IS home page (utils/isNoticeRows),
   * not a spolky_events row. Never counted, never cached with the society feed.
   */
  source?: 'is';
  viewCount?: number;
  clickCount?: number;
}
