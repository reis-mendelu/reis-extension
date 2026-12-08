/**
 * Which days the phone's day strip shows, and the date arithmetic around it.
 *
 * Lifted out of `DayChips` because the strip is no longer the only thing that
 * needs the answer: the screen header now labels the week the strip is showing,
 * and two independent computations of "which week is this" is precisely how the
 * strip and the header came to disagree the first time — the row was anchored
 * to `schedule.weekStart`, which `syncSchedule` writes as the semester start,
 * so a device in April offered five days in February.
 */

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y as number, (m as number) - 1, d as number);
}

/** IS's compact form, which is how `lessonDates` is keyed. */
export function toCompact(iso: string): string {
  return iso.replace(/-/g, '');
}

export function mondayOf(iso: string): Date {
  const date = fromIso(iso);
  const day = date.getDay();
  // Sunday is 0, so `1 - day` would jump FORWARD into the next week —
  // walk back six days instead.
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day));
  return date;
}

export function shiftIso(iso: string, days: number): string {
  const date = fromIso(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

const NONE: ReadonlySet<string> = new Set();

/** Whether any stored lesson falls on the given weekday (0 = Sunday … 6). */
function taughtOn(lessonDates: ReadonlySet<string>, weekday: number): boolean {
  for (const compact of lessonDates) {
    const d = new Date(+compact.slice(0, 4), +compact.slice(4, 6) - 1, +compact.slice(6, 8));
    if (d.getDay() === weekday) return true;
  }
  return false;
}

/**
 * Mon–Fri, plus Saturday and/or Sunday for a student who is ever taught on
 * them — in every week, not only the weeks that happen to hold a lesson.
 *
 * The weekend is a property of the STUDENT: "ukazuj to pouze pro lidi, co mají
 * výuku v ty dny o víkendu — pokud student v těch dnech nikdy mít výuku
 * nebude, neukazuj mu to". Two rules came before this one and each failed a
 * different student:
 *
 * - Mon–Fri plus a weekend day only when THAT week had a lesson on it. A
 *   combined-study student could not select their Saturday in the weeks
 *   between teaching blocks — no chip, and the agenda follows the chip.
 * - Always all seven. Every full-time student got two empty chips all
 *   semester.
 *
 * `lessonDates` is the whole stored semester (`syncSchedule` keeps it all), so
 * "has this student ever got a Saturday lesson" is answerable, and answering
 * it per student settles both. The desktop grid still widens per week — see
 * `visibleDayCount` in `WeeklyCalendar/useCalendarData.ts`.
 *
 * One exception: TODAY is always in its own week. On Saturday 3 October 2026
 * the calendar opened on today and the strip had no chip for it, so nothing on
 * screen said which day it was — "I just don't know what day is today". Every
 * calendar app surveyed keeps today on screen; only today's week grows. The
 * desktop grid's `visibleDayCount` makes the same exception.
 */
export function weekDays(
  selectedIso: string,
  lessonDates: ReadonlySet<string>,
  todayIso: string,
  /**
   * Days ('YYYY-MM-DD') shown in their week whatever the weekend rule says:
   * the days a society event the student may see starts on
   * (`useEventStartDays`), so a Saturday party has a chip, an emoji and a
   * column. Like today, a property of that week only.
   */
  alsoShow: ReadonlySet<string> = NONE
): Date[] {
  const monday = mondayOf(selectedIso);
  const saturday = taughtOn(lessonDates, 6);
  const sunday = taughtOn(lessonDates, 0);
  // An event's Sunday brings its Saturday: a sixth column is read as Saturday,
  // so a skipped one would mislead. The extension's grid is contiguous too, so
  // for events both trees show Monday through the last day with one (Elijah
  // 8. 12.). The lesson rule above stays per weekday, as Dominik decided it.
  const sundayIso = new Date(monday);
  sundayIso.setDate(monday.getDate() + 6);
  const eventSunday = alsoShow.has(toIso(sundayIso));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return date;
  }).filter(
    (date, i) =>
      i < 5 ||
      (i === 5 && (saturday || eventSunday)) ||
      (i === 6 && sunday) ||
      toIso(date) === todayIso ||
      alsoShow.has(toIso(date))
  );
}

/**
 * One swipe of the agenda: the next (or previous) day the strip SHOWS.
 *
 * Plain `shiftIso(iso, ±1)` walked a full-time student from Friday onto an
 * empty Saturday and Sunday that the strip above has no chip for. Asking
 * `weekDays` for each candidate keeps the swipe and the strip one rule — and
 * works from a hidden day too, since the calendar can open on a Saturday.
 * Seven tries always suffice: Monday–Friday are shown in every week.
 */
export function stepDay(
  iso: string,
  steps: -1 | 1,
  lessonDates: ReadonlySet<string>,
  todayIso: string,
  alsoShow: ReadonlySet<string> = NONE
): string {
  let candidate = iso;
  for (let i = 0; i < 7; i++) {
    candidate = shiftIso(candidate, steps);
    if (weekDays(candidate, lessonDates, todayIso, alsoShow).some((d) => toIso(d) === candidate)) {
      return candidate;
    }
  }
  return shiftIso(iso, steps);
}

/**
 * One week arrow (or week swipe): the same weekday `steps` weeks away, or —
 * when that day is a weekend the target week does not show — the last day it
 * does. Hidden days are only ever Saturday and Sunday, so the last shown day is
 * also the nearest one.
 *
 * Plain `shiftIso(iso, ±7)` took a student from today's Saturday (shown,
 * because it is today) to next week's Saturday (hidden): the header named a
 * day the strip had no chip for, the very defect the today chip fixed.
 *
 * Stepping INTO today's week lands on today, whatever day it left — the way
 * Apple's month view selects today in the current month. The clamp alone was
 * not reversible: Saturday 3 October went forward to Friday 9 and back to
 * Friday 2, so "returning to today highlights Friday instead". Coming back to
 * this week is a way back to today, and the mark and the selection meet again.
 */
export function stepWeek(
  iso: string,
  steps: number,
  lessonDates: ReadonlySet<string>,
  todayIso: string,
  alsoShow: ReadonlySet<string> = NONE
): string {
  const target = shiftIso(iso, steps * 7);
  if (toIso(mondayOf(target)) === toIso(mondayOf(todayIso))) return todayIso;
  const shown = weekDays(target, lessonDates, todayIso, alsoShow).map(toIso);
  return shown.includes(target) ? target : (shown[shown.length - 1] ?? target);
}

/**
 * Where Den opens when the student switches to it from Týden with the icon
 * pill (spec 2026-10-30, decision 12): today if the shown week holds it — in
 * this week "Den" means today — else the shown week's first day with lessons,
 * else its first shown day. Never a day outside the week on screen.
 */
export function denLandingDay(
  selectedIso: string,
  lessonDates: ReadonlySet<string>,
  todayIso: string,
  alsoShow: ReadonlySet<string> = NONE
): string {
  const days = weekDays(selectedIso, lessonDates, todayIso, alsoShow).map(toIso);
  if (days.includes(todayIso)) return todayIso;
  return days.find((iso) => lessonDates.has(toCompact(iso))) ?? days[0] ?? selectedIso;
}
