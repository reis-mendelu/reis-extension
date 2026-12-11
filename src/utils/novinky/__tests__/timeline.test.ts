import { describe, it, expect } from 'vitest';
import { buildTimeline, recordHistory, toStored, type FeedSource } from '../timeline';
import { MetaSchema } from '../../../types/schemas/meta.schema';
import type { DeadlineAlert } from '../../../hooks/useDeadlineAlerts';
import type { SpolekNotification } from '../../../services/spolky/types';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 10, 15, 0).getTime();

const alert = (over: Partial<DeadlineAlert> = {}): FeedSource => ({
  kind: 'alert',
  alert: {
    id: 'zaznamnik-1',
    type: 'zaznamnik-points',
    title: 'Statistika',
    body: 'Test 2: 8',
    ...over,
  },
});
const post = (id: string, createdAt: string): FeedSource => ({
  kind: 'notification',
  notification: {
    id,
    title: id,
    body: '',
    createdAt,
    expiresAt: '2026-12-31',
    priority: 'normal',
  } as SpolekNotification,
});

describe('recordHistory', () => {
  it('a row arrives when reIS first shows it, and keeps that arrival', () => {
    const seed = { key: 'n:old', firstSeenAt: NOW - DAY, source: post('old', '2026-12-09') };
    const first = recordHistory([seed as never], [alert()], NOW, false)!;
    expect(first.find((e) => e.key === 'a:zaznamnik-1')?.firstSeenAt).toBe(NOW);
    const later = recordHistory(first, [alert()], NOW + 3_600_000, false);
    expect(later).toBeNull();
  });

  it('the very first recording dates society posts by publication, not by now', () => {
    const h = recordHistory([], [post('p1', '2026-12-08T10:00:00Z'), alert()], NOW, true)!;
    expect(h.find((e) => e.key === 'n:p1')?.firstSeenAt).toBe(Date.parse('2026-12-08T10:00:00Z'));
    expect(h.find((e) => e.key === 'a:zaznamnik-1')?.firstSeenAt).toBe(NOW);
  });

  it('forgets what arrived more than 30 days ago', () => {
    const old = recordHistory([], [alert({ id: 'x' })], NOW - 31 * DAY, false)!;
    const h = recordHistory(old, [alert()], NOW, false)!;
    expect(h.map((e) => e.key)).toEqual(['a:zaznamnik-1']);
  });

  it('a "Nový termín" row under a new id continues the one it was, keeping its arrival', () => {
    const terms = (id: string, parts: string[]) =>
      alert({ id, type: 'exam-new-term', parts, title: 'Mikroekonomie' });
    const h1 = recordHistory([], [terms('exam-new-a|b', ['a', 'b'])], NOW - DAY, false)!;
    const h2 = recordHistory(h1, [terms('exam-new-b', ['b'])], NOW, false)!;
    expect(h2).toHaveLength(1);
    expect(h2[0]).toMatchObject({ key: 'a:exam-new-b', firstSeenAt: NOW - DAY });
  });

  it('stores a deadline as text and never the running hour count', () => {
    const deadline = new Date(NOW + 5 * 3_600_000);
    const h = recordHistory(
      [
        {
          key: 'seed',
          firstSeenAt: NOW,
          source: { kind: 'alert', alert: { id: 'seed', type: 'assignment', title: '', body: '' } },
        },
      ],
      [alert({ id: 'odev-1', type: 'assignment', deadline, hoursUntil: 5 })],
      NOW,
      false
    )!;
    const stored = h.find((e) => e.key === 'a:odev-1')!.source;
    expect(stored.kind === 'alert' && stored.alert.deadline).toBe(deadline.toISOString());
    expect(JSON.stringify(stored)).not.toContain('hoursUntil');
  });
  // The meta store rejects an `undefined` anywhere, and one linkless post
  // (link: undefined) would drop the whole history unwritten.
  it('stores plain JSON, with no undefined fields the meta store would reject', () => {
    const linkless = post('p', '2026-12-09');
    (linkless as { notification: { link?: string } }).notification.link = undefined;
    const stored = [linkless, alert({ link: undefined })].map(toStored);
    expect(JSON.stringify(stored)).not.toContain('undefined');
    expect(MetaSchema.safeParse(stored).success).toBe(true);
  });

  // Whether posts are still being seeded is the caller's to say: read off the
  // rows, an IS row recorded first, an empty first feed or expired posts would
  // each answer it wrongly.
  it('dates a post by publication only while seeding, whatever the history holds', () => {
    const isOnly = recordHistory([], [alert()], NOW, true)!;
    const p = post('p', '2026-12-01T10:00:00Z');
    const seeding = recordHistory(isOnly, [alert(), p], NOW + 60_000, true)!;
    expect(seeding.find((e) => e.key === 'n:p')?.firstSeenAt).toBe(
      Date.parse('2026-12-01T10:00:00Z')
    );
    const after = recordHistory([], [p], NOW, false)!;
    expect(after.find((e) => e.key === 'n:p')?.firstSeenAt).toBe(NOW);
  });

  it('a row still live keeps its arrival past 30 days', () => {
    const old = { key: 'a:zaznamnik-1', firstSeenAt: NOW - 40 * DAY, source: toStored(alert()) };
    const next = recordHistory([old], [alert(), post('x', '2026-12-10')], NOW, false)!;
    expect(next.find((e) => e.key === 'a:zaznamnik-1')?.firstSeenAt).toBe(NOW - 40 * DAY);
  });
});

describe('buildTimeline', () => {
  it('lists newest arrival first, live and remembered rows together', () => {
    const history = [
      {
        key: 'a:gone',
        firstSeenAt: NOW - 2 * DAY,
        source: {
          kind: 'alert' as const,
          alert: { id: 'gone', type: 'assignment' as const, title: 'Matematika', body: 'DÚ 4' },
        },
      },
      {
        key: 'a:zaznamnik-1',
        firstSeenAt: NOW - DAY,
        source: {
          kind: 'alert' as const,
          alert: {
            id: 'zaznamnik-1',
            type: 'zaznamnik-points' as const,
            title: 'Statistika',
            body: 'Test 2: 8',
          },
        },
      },
    ];
    const items = buildTimeline(history, [alert(), post('fresh', '2026-12-10')], NOW);
    expect(items.map((i) => i.key)).toEqual(['n:fresh', 'a:zaznamnik-1', 'a:gone']);
    expect(items.map((i) => i.live)).toEqual([true, true, false]);
  });

  it('a remembered row the student has since hidden is left out', () => {
    const history = [
      { key: 'n:p1', firstSeenAt: NOW - DAY, source: post('p1', '2026-12-09') as never },
    ];
    expect(buildTimeline(history, [], NOW, () => false)).toEqual([]);
  });

  it('a remembered deadline gets its hours again from its date', () => {
    const at = new Date(NOW + 10 * 3_600_000).toISOString();
    const history = [
      {
        key: 'a:o',
        firstSeenAt: NOW - DAY,
        source: {
          kind: 'alert' as const,
          alert: { id: 'o', type: 'assignment' as const, title: 'M', body: 'b', deadline: at },
        },
      },
    ];
    const [item] = buildTimeline(history, [], NOW);
    expect(item?.source.kind === 'alert' && item.source.alert.hoursUntil).toBe(10);
  });
});
