import { describe, it, expect } from 'vitest';
import { pushRowsOf, pushText } from '../pushText';
import { translate } from '../../../i18n/translate';
import type { SpolekNotification } from '../../../services/spolky/types';
import type { PushRow } from '../pushPlan';

// RE-004, mockup m4: a society notification says what, when and where in one
// line, and a batch names each event with its day.
const NOW = new Date(2026, 11, 6, 10, 0); // Sunday 6 Dec 2026
const t = (key: string, p?: Record<string, string | number>) => translate('cz', key, p);

const feedRow = (over: Partial<SpolekNotification>): SpolekNotification => ({
  id: 'e1',
  associationId: 'ey',
  title: 'Workshop EY',
  body: '',
  createdAt: '2026-12-01T10:00:00Z',
  expiresAt: '2026-12-09T23:59:00Z',
  startsAt: '2026-12-09',
  time: '17:00',
  location: 'Orlí 36',
  venueKind: 'offcampus',
  priority: 'normal',
  ...over,
});

const rowsOf = (...feed: SpolekNotification[]): PushRow[] => pushRowsOf([], feed, () => 'EY');
const one = (row: PushRow) => ({ kind: 'societies' as const, rows: [row] });

describe('one society event (m4)', () => {
  it('is "title · day date time · place"', () => {
    const [row] = rowsOf(feedRow({}));
    expect(pushText(one(row!), t, 'cs-CZ', NOW)).toEqual({
      title: 'Workshop EY · St 9. 12. 17:00 · Orlí 36',
      body: 'EY',
    });
  });

  it('leaves out what the event does not have, and never a TBA place', () => {
    const [row] = rowsOf(feedRow({ time: null, location: 'upřesníme', venueKind: 'tba' }));
    expect(pushText(one(row!), t, 'cs-CZ', NOW).title).toBe('Workshop EY · St 9. 12.');
  });

  it('a trip already under way says until when', () => {
    const [row] = rowsOf(
      feedRow({ startsAt: '2026-11-25', endDate: '2026-12-18', time: null, location: null })
    );
    expect(pushText(one(row!), t, 'cs-CZ', NOW).title).toBe(
      'Workshop EY · Probíhá · do pá 18. 12.'
    );
  });

  it('a row without a day (an old cache) keeps the title and the society', () => {
    const [row] = rowsOf(feedRow({ startsAt: undefined }));
    expect(pushText(one(row!), t, 'cs-CZ', NOW)).toEqual({ title: 'Workshop EY', body: 'EY' });
  });
});

describe('several society events (m4)', () => {
  it('this week: the count, then each event after its weekday, in date order', () => {
    const rows = rowsOf(
      feedRow({ id: 'a' }),
      feedRow({ id: 'b', title: 'Pro Dobro Vánoc', startsAt: '2026-12-08', time: '10:00' }),
      feedRow({ id: 'c', title: 'Karneval na ledě', startsAt: '2026-12-08', time: '20:30' })
    );
    const monday = new Date(2026, 11, 7, 9, 0);
    expect(pushText({ kind: 'societies', rows }, t, 'cs-CZ', monday)).toEqual({
      title: '3 akce tento týden',
      body: 'Út Pro Dobro Vánoc, Út Karneval na ledě, St Workshop EY',
    });
    // On Sunday 6 Dec they are next week's: not "tento týden", but two and
    // three days off, so the weekday still names the day.
    expect(pushText({ kind: 'societies', rows }, t, 'cs-CZ', NOW)).toEqual({
      title: '3 nové akce',
      body: 'Út Pro Dobro Vánoc, Út Karneval na ledě, St Workshop EY',
    });
  });

  it('spread past this week: "nové akce", each with its date', () => {
    const rows = rowsOf(
      feedRow({ id: 'a' }),
      feedRow({ id: 'b', title: 'BU Karaoke', startsAt: '2026-12-14', time: null })
    );
    expect(pushText({ kind: 'societies', rows }, t, 'cs-CZ', NOW)).toEqual({
      title: '2 nové akce',
      body: 'St 9. 12. Workshop EY, Po 14. 12. BU Karaoke',
    });
  });

  it('five or more take the other plural', () => {
    const rows = rowsOf(
      ...['a', 'b', 'c', 'd', 'e'].map((id) => feedRow({ id, startsAt: '2026-12-20' }))
    );
    expect(pushText({ kind: 'societies', rows }, t, 'cs-CZ', NOW).title).toBe('5 nových akcí');
  });

  it('in English', () => {
    const en = (key: string, p?: Record<string, string | number>) => translate('en', key, p);
    const rows = rowsOf(feedRow({ id: 'a' }), feedRow({ id: 'b', startsAt: '2026-12-10' }));
    expect(pushText({ kind: 'societies', rows }, en, 'en-US', new Date(2026, 11, 7)).title).toBe(
      '2 events this week'
    );
  });

  it('a batch holding a row without a day falls back to the plain list', () => {
    const rows = rowsOf(feedRow({ id: 'a' }), feedRow({ id: 'b', startsAt: undefined }));
    expect(pushText({ kind: 'societies', rows }, t, 'cs-CZ', NOW)).toEqual({
      title: 'Novinky od spolků',
      body: 'Workshop EY',
    });
  });
});
