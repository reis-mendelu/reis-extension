import {
  answerAppealLog,
  nextAppealLog,
  type AppealContext,
  type AppealLog,
} from '../supportAppeal';

/** Shared by the supportAppeal*.test.ts files: injected Prague days, a walk through the calendar. */

export const NOON = (day: string) => Date.parse(`${day}T11:00:00Z`);

/** An install first used on `firstDay`, with the products in, no badge. */
export function ctx(today: string, over: Partial<AppealContext> = {}): AppealContext {
  return {
    today,
    now: NOON(today),
    firstDay: '2026-09-01',
    badgeEnd: null,
    hasProducts: true,
    ...over,
  };
}

/** The log a first evaluation on `today` leaves, as on a new install's first day. */
export const fresh = (today: string) => nextAppealLog(null, ctx(today, { firstDay: today }));

/** Runs the evaluation day by day, answering every row the day it appears. */
export function walk(log: AppealLog, from: string, to: string, over: Partial<AppealContext> = {}) {
  const asked: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 864e5) {
    const day = new Date(t).toISOString().slice(0, 10);
    log = nextAppealLog(log, ctx(day, over));
    if (log.open) {
      asked.push(`${day} ${log.open.kind}`);
      log = answerAppealLog(log, day);
    }
  }
  return { log, asked };
}
