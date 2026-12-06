import { describe, it, expect } from 'vitest';
import { calendarRange, googleCalendarUrl } from '../calendarExport';

const base = {
  title: 'Workshop Kariérní start & networking',
  date: '2026-12-09',
  endDate: null as string | null,
  time: '17:00' as string | null,
  location: 'EY Brno, Palác Magnum, Orlí 36' as string | null,
  notes: 'Pořádá EY',
};

describe('calendarRange', () => {
  it('a timed event with no end gets two hours (changeable in the editor)', () => {
    const r = calendarRange(base);
    expect(r.allDay).toBe(false);
    expect(r.start).toEqual({ y: 2026, m: 12, d: 9, h: 17, mi: 0 });
    expect(r.end).toEqual({ y: 2026, m: 12, d: 9, h: 19, mi: 0 });
  });

  it('two hours past 23:00 rolls into the next day, and the next month', () => {
    const r = calendarRange({ ...base, date: '2026-12-31', time: '23:00' });
    expect(r.end).toEqual({ y: 2027, m: 1, d: 1, h: 1, mi: 0 });
  });

  it('an event with no time is all day', () => {
    const r = calendarRange({ ...base, time: null });
    expect(r.allDay).toBe(true);
    expect(r.start).toEqual({ y: 2026, m: 12, d: 9, h: 0, mi: 0 });
    // exclusive end: the next day
    expect(r.end).toEqual({ y: 2026, m: 12, d: 10, h: 0, mi: 0 });
  });

  it('a multi-day trip spans all its days, all day', () => {
    const r = calendarRange({ ...base, date: '2026-12-11', endDate: '2026-12-13', time: '07:30' });
    expect(r.allDay).toBe(true);
    expect(r.start).toEqual({ y: 2026, m: 12, d: 11, h: 0, mi: 0 });
    expect(r.end).toEqual({ y: 2026, m: 12, d: 14, h: 0, mi: 0 });
  });
});

describe('googleCalendarUrl', () => {
  it('builds a TEMPLATE link in Prague time with title, place and notes', () => {
    const u = new URL(googleCalendarUrl(base));
    expect(u.origin + u.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(u.searchParams.get('action')).toBe('TEMPLATE');
    expect(u.searchParams.get('text')).toBe(base.title);
    expect(u.searchParams.get('dates')).toBe('20261209T170000/20261209T190000');
    expect(u.searchParams.get('ctz')).toBe('Europe/Prague');
    expect(u.searchParams.get('location')).toBe(base.location);
    expect(u.searchParams.get('details')).toBe('Pořádá EY');
  });

  it('an all-day event uses dates only', () => {
    const u = new URL(googleCalendarUrl({ ...base, time: null, location: null }));
    expect(u.searchParams.get('dates')).toBe('20261209/20261210');
    expect(u.searchParams.has('location')).toBe(false);
  });

  it('never writes "konec neznámý" anywhere', () => {
    expect(decodeURIComponent(googleCalendarUrl(base))).not.toMatch(/nezn/i);
  });
});
