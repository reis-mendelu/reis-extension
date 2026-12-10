import type { DeadlineAlert } from '../../hooks/useDeadlineAlerts';
import type { SpolekNotification } from '../../services/spolky/types';

/**
 * Novinky as one list, newest first, the way Slack's and Teams' activity
 * feeds read (Dominik, 10 Dec 2026). A row's place is WHEN IT ARRIVED: the
 * first time reIS showed it, not the date it is about. A list sorted by
 * exam date would put a test next week above points that came in an hour ago,
 * and stop reading as a timeline.
 *
 * Arrival needs memory: the rows themselves are rebuilt from IS on every
 * sync and a deadline row vanishes once its date passes. So reIS keeps a small
 * history, on the device only (`meta.novinky_history`, wiped with everything
 * else at sign-out), for 30 days, as Teams does. Nothing about it is sent.
 */
export const HISTORY_DAYS = 30;
const HISTORY_MS = HISTORY_DAYS * 86_400_000;
/** A ceiling well above a month of real rows, so a bug cannot grow it without end. */
const MAX_ENTRIES = 400;

export type FeedSource =
  | { kind: 'alert'; alert: DeadlineAlert }
  | { kind: 'notification'; notification: SpolekNotification };

/** What is stored: the alert's date as text, and no `hoursUntil`, which changes every minute. */
export type StoredAlert = Omit<DeadlineAlert, 'deadline' | 'hoursUntil'> & { deadline?: string };
export type StoredSource =
  | { kind: 'alert'; alert: StoredAlert }
  | { kind: 'notification'; notification: SpolekNotification };

export interface HistoryEntry {
  key: string;
  /** Epoch ms when reIS first showed the row. */
  firstSeenAt: number;
  source: StoredSource;
}

export interface TimelineItem {
  key: string;
  arrivedAt: number;
  /** False for a row only the history remembers (its date passed, or IS dropped it). */
  live: boolean;
  source: FeedSource;
}

export const keyOf = (s: FeedSource | StoredSource): string =>
  s.kind === 'alert' ? `a:${s.alert.id}` : `n:${s.notification.id}`;

/**
 * Plain JSON, with no `undefined` fields: the meta store's schema rejects an
 * `undefined` anywhere (a linkless post's `link: undefined`), and one such
 * field would drop the whole history unwritten.
 */
export function toStored(s: FeedSource): StoredSource {
  if (s.kind === 'notification') return JSON.parse(JSON.stringify(s)) as StoredSource;
  const { deadline, hoursUntil: _drop, ...rest } = s.alert;
  return JSON.parse(
    JSON.stringify({
      kind: 'alert',
      alert: { ...rest, ...(deadline ? { deadline: deadline.toISOString() } : {}) },
    })
  ) as StoredSource;
}

export function fromStored(s: StoredSource, now: number): FeedSource {
  if (s.kind === 'notification') return s;
  const { deadline, ...rest } = s.alert;
  if (!deadline) return { kind: 'alert', alert: rest };
  const at = new Date(deadline);
  return {
    kind: 'alert',
    alert: { ...rest, deadline: at, hoursUntil: (at.getTime() - now) / 3_600_000 },
  };
}

/**
 * The same row under a new id is not news. A "Nový termín" row's id lists its
 * dates and changes as one drops out; a new box's row changes id when it falls
 * due within 48 hours. Both keep the arrival of the row they continue.
 */
function continues(prev: StoredSource, next: FeedSource): boolean {
  if (prev.kind !== 'alert' || next.kind !== 'alert') return false;
  const a = prev.alert;
  const b = next.alert;
  if (a.type !== b.type) return false;
  if (b.parts?.length && a.parts?.length) return b.parts.every((p) => a.parts!.includes(p));
  return !!b.boxKey && a.boxKey === b.boxKey;
}

/**
 * The history after seeing `live` at `now`: new rows arrive now, known rows
 * keep their arrival and take the latest text, and anything older than 30 days
 * goes. Null when nothing changed, so the caller writes to disk only then.
 *
 * A society post published before `seededAt` (when the society feed first
 * answered on this device; null until it has) is dated by its publication,
 * not by now, so the list does not start as one block of rows that all
 * "arrived" this minute. A moment rather than a flag, and the caller's rather
 * than read off the rows: an IS row recorded first, an empty first feed,
 * expired posts, or a post the student's preferences let in only later would
 * each give the wrong answer otherwise.
 */
export function recordHistory(
  prev: HistoryEntry[],
  live: FeedSource[],
  now: number,
  seededAt: number | null
): HistoryEntry[] | null {
  const byKey = new Map(prev.map((e) => [e.key, e]));
  let changed = false;
  for (const s of live) {
    const key = keyOf(s);
    const stored = toStored(s);
    const known = byKey.get(key);
    if (known) {
      if (JSON.stringify(known.source) !== JSON.stringify(stored)) {
        byKey.set(key, { ...known, source: stored });
        changed = true;
      }
      continue;
    }
    const predecessor = [...byKey.values()].find((e) => continues(e.source, s));
    if (predecessor) byKey.delete(predecessor.key);
    const published = s.kind === 'notification' ? Date.parse(s.notification.createdAt) : NaN;
    const firstSeenAt =
      predecessor?.firstSeenAt ??
      (Number.isFinite(published) && (seededAt === null || published <= seededAt)
        ? Math.min(published, now)
        : now);
    byKey.set(key, { key, firstSeenAt, source: stored });
    changed = true;
  }
  // 30 days for what only the history remembers; a row still on today's list
  // (a new box nobody has opened for weeks) keeps its arrival however old.
  const liveKeys = new Set(live.map(keyOf));
  const kept = [...byKey.values()]
    .filter((e) => liveKeys.has(e.key) || now - e.firstSeenAt <= HISTORY_MS)
    .sort((a, b) => b.firstSeenAt - a.firstSeenAt)
    .slice(0, MAX_ENTRIES);
  if (kept.length !== byKey.size) changed = true;
  return changed ? kept : null;
}

/**
 * Novinky's rows, newest first: today's rows, then what the history
 * remembers of the last 30 days. A live row not yet in the history (the first
 * render, before the history is written) arrives now. `keepPast` decides
 * whether a remembered society row may still show: a society the student has
 * since hidden takes its old rows with it.
 */
export function buildTimeline(
  history: HistoryEntry[],
  live: FeedSource[],
  now: number,
  keepPast: (s: FeedSource) => boolean = () => true
): TimelineItem[] {
  const arrived = new Map(history.map((e) => [e.key, e.firstSeenAt]));
  const liveKeys = new Set<string>();
  const items: TimelineItem[] = live.map((source, i) => {
    const key = keyOf(source);
    liveKeys.add(key);
    // A sliver per position, so rows that arrive together keep the feed's order.
    return { key, arrivedAt: arrived.get(key) ?? now - i, live: true, source };
  });
  for (const e of history) {
    if (liveKeys.has(e.key) || now - e.firstSeenAt > HISTORY_MS) continue;
    const source = fromStored(e.source, now);
    if (keepPast(source)) items.push({ key: e.key, arrivedAt: e.firstSeenAt, live: false, source });
  }
  return items.sort((a, b) => b.arrivedAt - a.arrivedAt);
}
