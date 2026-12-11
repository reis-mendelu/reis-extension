import { describe, it, expect } from 'vitest';
import { ageLabel, upcomingLabel } from '../rowTime';
import type { DeadlineAlert } from '../../../hooks/useDeadlineAlerts';

const H = 3_600_000;
const NOW = new Date(2026, 11, 10, 15, 0).getTime();
const t = (key: string, p?: Record<string, string | number>) =>
  ({
    'notifications.age.minutes': `${p?.n} min`,
    'notifications.age.hours': `${p?.n} h`,
    'notifications.age.days': `${p?.n} d`,
    'notifications.age.weeks': `${p?.n} týd.`,
    'notifications.yesterday': 'Včera',
    'deadlines.today': 'Dnes',
    'deadlines.tomorrow': 'Zítra',
    'deadlines.hoursLeft': `za ${p?.h} h`,
    'deadlines.lessThanHour': 'za méně než 1 h',
    'odevzdavarny.until': `do ${p?.date}`,
  })[key] ?? key;

const at = (type: DeadlineAlert['type'], ms: number): DeadlineAlert => ({
  id: 'x',
  type,
  title: '',
  body: '',
  deadline: new Date(NOW + ms),
});

describe('ageLabel', () => {
  it.each([
    [NOW - 30_000, '1 min'],
    [NOW - 25 * 60_000, '25 min'],
    [NOW - 2 * H, '2 h'],
    [new Date(2026, 11, 9, 20, 0).getTime(), 'Včera'],
    [NOW - 3 * 24 * H, '3 d'],
    [NOW - 15 * 24 * H, '2 týd.'],
  ])('%s reads as %s', (arrived, label) => {
    expect(ageLabel(arrived, NOW, t)).toBe(label);
  });
});

describe('upcomingLabel', () => {
  it('counts the last two days of a closing registration in hours', () => {
    expect(upcomingLabel(at('exam-reg', 10 * H), NOW, 'cz', t)).toBe('za 10 h');
  });
  it("gives the student's own exam its day and time", () => {
    expect(upcomingLabel(at('exam-registered', 18 * H), NOW, 'cz', t)).toBe('Zítra · 9:00');
  });
  it('gives a new box further off its date', () => {
    expect(upcomingLabel(at('assignment-new', 10 * 24 * H), NOW, 'cz', t)).toBe('do 20. 12.');
  });
  it('says nothing once the date has passed, or for news', () => {
    expect(upcomingLabel(at('exam-reg', -H), NOW, 'cz', t)).toBeNull();
    expect(upcomingLabel(at('zaznamnik-points', H), NOW, 'cz', t)).toBeNull();
  });
});
