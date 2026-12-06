/**
 * Which Novinky rows become a system notification now. Pure: the phone's
 * src/mobile/novinkyNotifications feeds it the rows Novinky shows (the same
 * builders) and the ids it notified before.
 *
 * Every news row is notified once (the 1:1 model agreed 2026-11-17). Rows the
 * student has already seen in Novinky are recorded and not posted.
 *
 * Rows the device makes for itself are never posted, deliberately: "Nová
 * verze reISu", the console's questions, and Podpořit reIS's launch row,
 * appeal and expiry notice (Dominik, 2026-12-02: an ask for money is never a
 * lock-screen notification). None of them is an input here (guard:
 * podporitRowsStayInNovinky.test.ts). The first
 * run has no record: everything on screen then is recorded silently, or the
 * update that brings this would post a backlog.
 */

/** One notification per kind per run: Android gives each its own channel. */
export type PushKind = 'terms' | 'points' | 'boxes' | 'societies';

export interface PushRow {
  id: string;
  kind: PushKind;
  title: string;
  body: string;
  /** The subject a tap opens, when the row is about one. */
  courseCode?: string;
  /**
   * What the row is made of (a "Nový termín" row's dates). Its id changes when
   * one drops out; it is news only while it holds a part not announced yet.
   */
  parts?: string[];
  /** A society event's when and where (RE-004): the notification says them. */
  event?: PushEvent;
}

export interface PushEvent {
  date: string;
  endDate: string | null;
  time: string | null;
  place: string | null;
}

export interface PushGroup {
  kind: PushKind;
  rows: PushRow[];
}

const KIND_ORDER: PushKind[] = ['terms', 'points', 'boxes', 'societies'];

/** Ids old enough to have left Novinky are no use; the newest are kept. */
export const NOTIFIED_CAP = 500;

export function planPushes(
  rows: readonly PushRow[],
  notifiedBefore: readonly string[] | undefined,
  seenInApp: ReadonlySet<string>
): { post: PushGroup[]; notified: string[] } {
  const known = new Set(notifiedBefore ?? []);
  const isNews = (r: PushRow) =>
    !known.has(r.id) && (!r.parts || r.parts.some((p) => !known.has(p)));
  const fresh = rows.filter(isNews);
  // The rows on screen go last, so the cap only ever drops ids that left Novinky:
  // a dropped id of a row still shown would make it news again.
  const current = [...new Set(rows.flatMap((r) => [r.id, ...(r.parts ?? [])]))];
  const shown = new Set(current);
  const notified = [...[...known].filter((id) => !shown.has(id)), ...current].slice(-NOTIFIED_CAP);
  if (!notifiedBefore) return { post: [], notified };
  const toPost = fresh.filter((r) => !seenInApp.has(r.id));
  const post = KIND_ORDER.map((kind) => ({
    kind,
    rows: toPost.filter((r) => r.kind === kind),
  })).filter((g) => g.rows.length > 0);
  return { post, notified };
}
