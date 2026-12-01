import { fetchDualLanguageSchedule } from '../api/schedule';

/** The timetable window the sync reads: the academic year, or the summer term from March. */
export function scheduleWindow(now: Date = new Date()): { start: Date; end: Date } {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  if (currentMonth >= 8) {
    return { start: new Date(currentYear, 8, 1), end: new Date(currentYear + 1, 7, 31) };
  }
  if (currentMonth <= 1) {
    return { start: new Date(currentYear - 1, 8, 1), end: new Date(currentYear, 7, 31) };
  }
  return { start: new Date(currentYear, 1, 1), end: new Date(currentYear, 7, 31) };
}

export async function fetchFullSemesterSchedule(onUnreadable?: () => void) {
  return fetchDualLanguageSchedule(scheduleWindow(), onUnreadable);
}
