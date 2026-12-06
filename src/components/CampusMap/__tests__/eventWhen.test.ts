import { describe, it, expect } from 'vitest';
import {
  formatDayHeading,
  formatEventClock,
  formatEventWhen,
  formatEventCountdown,
} from '../eventWhen';
import { translate } from '../../../i18n/translate';

// The real Czech and English strings, so the tests read like the screen.
const cz = (k: string, p?: Record<string, string | number>) => translate('cz', k, p);
const en = (k: string, p?: Record<string, string | number>) => translate('en', k, p);

// Saturday 5. 12. 2026, midday.
const NOW = new Date('2026-12-05T12:00:00');
const ev = (date: string, time: string | null = null, endDate: string | null = null) => ({
  date,
  endDate,
  time,
});

describe('formatEventWhen', () => {
  // There is no end time in the data, so a time is always a start: "od".
  it('names the weekday and date, then the start: "St 9. 12. · od 17:00"', () => {
    expect(formatEventWhen(ev('2026-12-09', '17:00'), 'cs-CZ', cz, NOW)).toBe(
      'St 9. 12. · od 17:00'
    );
  });

  it('writes "9:00", not the stored "09:00"', () => {
    expect(formatEventWhen(ev('2026-12-09', '09:00'), 'cs-CZ', cz, NOW)).toBe(
      'St 9. 12. · od 9:00'
    );
  });

  it('shows only the date when the event has no time', () => {
    expect(formatEventWhen(ev('2026-12-09'), 'cs-CZ', cz, NOW)).toBe('St 9. 12.');
  });

  it('says "Dnes · od 17:00" and "Zítra" for the next two days', () => {
    expect(formatEventWhen(ev('2026-12-05', '17:00'), 'cs-CZ', cz, NOW)).toBe('Dnes · od 17:00');
    expect(formatEventWhen(ev('2026-12-06'), 'cs-CZ', cz, NOW)).toBe('Zítra');
    expect(formatEventWhen(ev('2026-12-06', '08:30'), 'cs-CZ', cz, NOW)).toBe('Zítra · od 8:30');
  });

  it('keeps the date instead of "Dnes" when asked for the absolute form', () => {
    expect(formatEventWhen(ev('2026-12-05', '17:00'), 'cs-CZ', cz, NOW, { absolute: true })).toBe(
      'So 5. 12. · od 17:00'
    );
  });

  // Every weekday abbreviation is capitalised, wherever it sits (Elijah).
  it('reads a running multi-day event as "Probíhá · do Ne 20. 12."', () => {
    const trip = ev('2026-12-01', '10:00', '2026-12-20');
    expect(formatEventWhen(trip, 'cs-CZ', cz, NOW)).toBe('Probíhá · do Ne 20. 12.');
    expect(formatEventWhen(trip, 'cs-CZ', cz, NOW, { absolute: true })).toBe(
      'Probíhá · do Ne 20. 12.'
    );
  });

  // The card, the rows and the detail show the same range (Elijah).
  it('a multi-day event that has not started reads as its range', () => {
    expect(formatEventWhen(ev('2026-12-09', '17:00', '2026-12-11'), 'cs-CZ', cz, NOW)).toBe(
      'St 9. 12. – Pá 11. 12. · od 17:00'
    );
    // Starting tomorrow: still the range, never "Zítra – Pá 11. 12.".
    expect(formatEventWhen(ev('2026-12-06', null, '2026-12-11'), 'cs-CZ', cz, NOW)).toBe(
      'Ne 6. 12. – Pá 11. 12.'
    );
  });

  it('the card says "od 17:00": a start, never a made-up end', () => {
    expect(formatEventWhen(ev('2026-12-09', '17:00'), 'cs-CZ', cz, NOW, { absolute: true })).toBe(
      'St 9. 12. · od 17:00'
    );
  });

  it('never prints an end it does not know', () => {
    for (const e of [ev('2026-12-09'), ev('2026-12-09', '17:00'), ev('2026-12-05')]) {
      expect(formatEventWhen(e, 'cs-CZ', cz, NOW)).not.toMatch(/konec|neznám/i);
    }
  });

  it('speaks English to Erasmus students', () => {
    expect(formatEventWhen(ev('2026-12-09', '17:00'), 'en-US', en, NOW)).toBe(
      'Wed, 12/9 · from 17:00'
    );
    expect(formatEventWhen(ev('2026-12-05', '17:00'), 'en-US', en, NOW)).toBe('Today · from 17:00');
  });

  it('counts calendar days across the autumn clock change', () => {
    // 25. 10. 2026 is the switch to winter time; a 24h step would be an hour off.
    const sat = new Date('2026-10-24T23:30:00');
    expect(formatEventWhen(ev('2026-10-25'), 'cs-CZ', cz, sat)).toBe('Zítra');
  });
});

describe('formatEventCountdown', () => {
  it('Dnes / Zítra / za N dny / za N dní', () => {
    expect(formatEventCountdown(ev('2026-12-05'), cz, NOW)).toBe('Dnes');
    expect(formatEventCountdown(ev('2026-12-06'), cz, NOW)).toBe('Zítra');
    expect(formatEventCountdown(ev('2026-12-08'), cz, NOW)).toBe('za 3 dny');
    expect(formatEventCountdown(ev('2026-12-09'), cz, NOW)).toBe('za 4 dny');
    expect(formatEventCountdown(ev('2026-12-10'), cz, NOW)).toBe('za 5 dní');
  });

  it('English has one plural', () => {
    expect(formatEventCountdown(ev('2026-12-08'), en, NOW)).toBe('in 3 days');
    expect(formatEventCountdown(ev('2026-12-10'), en, NOW)).toBe('in 5 days');
  });

  it('a running multi-day event has none: its "Probíhá" says it', () => {
    expect(formatEventCountdown(ev('2026-12-01', null, '2026-12-20'), cz, NOW)).toBeNull();
  });

  it('nothing for a past or undateable event', () => {
    expect(formatEventCountdown(ev('2026-12-01'), cz, NOW)).toBeNull();
    expect(formatEventCountdown(ev('not-a-date'), cz, NOW)).toBeNull();
  });
});

describe("formatEventClock (the list's time column)", () => {
  it('"9:00", without the stored leading zero', () => {
    expect(formatEventClock(ev('2026-12-09', '09:00'), NOW)).toBe('9:00');
  });

  it('nothing for an event without a time, or a trip already running', () => {
    expect(formatEventClock(ev('2026-12-09'), NOW)).toBeNull();
    expect(formatEventClock(ev('2026-12-01', '10:00', '2026-12-20'), NOW)).toBeNull();
  });
});

describe('formatDayHeading', () => {
  it('the whole weekday and the date', () => {
    expect(formatDayHeading('2026-12-08', 'cs-CZ')).toBe('úterý 8. 12.');
    expect(formatDayHeading('2026-12-08', 'en-US')).toBe('Tuesday, 12/8');
  });
});
