import type { Odevzdavarna } from '../api/odevzdavarny';

/**
 * Deadline of a box, from IS's Czech `DD.MM.YYYY HH:MM` (local time).
 * The English page prints MM/DD/YYYY; the fetcher never stores that.
 */
export function boxDeadline(box: Odevzdavarna): Date | null {
  const m = box.deadline.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?: (\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  return new Date(Number(y), Number(mo) - 1, Number(d), Number(h ?? 0), Number(mi ?? 0));
}

/**
 * Whether a student can still upload. IS's own flag decides when present; a
 * row cached by an older build has none and reads as open, and a passed
 * deadline closes a box even before the next sync says so.
 */
export function isBoxOpen(box: Odevzdavarna, now: number): boolean {
  if (box.isOpen === false) return false;
  const deadline = boxDeadline(box);
  return !deadline || deadline.getTime() > now;
}

const time = (b: Odevzdavarna) => boxDeadline(b)?.getTime() ?? Infinity;

/** Open boxes soonest first; closed ones most recent first. */
export function splitBoxes(boxes: Odevzdavarna[], now: number) {
  const open = boxes.filter((b) => isBoxOpen(b, now)).sort((a, b) => time(a) - time(b));
  const closed = boxes
    .filter((b) => !isBoxOpen(b, now))
    .sort((a, b) => (boxDeadline(b)?.getTime() ?? 0) - (boxDeadline(a)?.getTime() ?? 0));
  return { open, closed };
}

export type BoxState = 'empty' | 'unconfirmed' | 'confirmed';

/**
 * IS takes a submission in two steps: upload files, then confirm. A box moves
 * to the "s odevzdanými soubory" table only on the second, and stays there once
 * it closes. So files in a box under "Kam mohu odevzdávat" or "Kam nemohu
 * odevzdávat" were uploaded, not handed in: IS's own note above the latter
 * says "nedostupné odevzdávárny bez potvrzeného odevzdání souborů". Only a row
 * cached before the parser kept `section` has no table to go by and reads by
 * its files, as it always did.
 */
export function boxState(box: Odevzdavarna): BoxState {
  if (box.section === 'submitted') return 'confirmed';
  if (box.fileCount === 0) return 'empty';
  return box.section === undefined ? 'confirmed' : 'unconfirmed';
}

/**
 * Open boxes the student has not handed in (nothing uploaded, or uploaded but
 * not confirmed) with a deadline within `days`. Teachers leave some boxes open
 * for the whole year, so "open" alone is not "due".
 */
export function boxesDueSoon(boxes: Odevzdavarna[], now: number, days: number) {
  const until = now + days * 86_400_000;
  return splitBoxes(boxes, now).open.filter((b) => {
    const t = boxDeadline(b)?.getTime();
    return boxState(b) !== 'confirmed' && t !== undefined && t <= until;
  });
}

/**
 * The course code to open a box's subject by. The parser reads it from IS;
 * rows cached before it did fall back to the subject with the same predmet id.
 */
export function boxCourseCode(
  box: Odevzdavarna,
  subjects: Record<string, { subjectId?: string }> | undefined
): string | null {
  if (box.courseCode) return box.courseCode;
  const match = Object.entries(subjects ?? {}).find(([, s]) => s.subjectId === box.courseId);
  return match?.[0] ?? null;
}

/**
 * Whether the subject's Záznamník tab will list this box. It finds boxes by
 * the subject store's predmet id, and the sync also reads the previous period:
 * a box of a subject the store does not hold — or holds under this period's
 * id — would open an empty tab on the extension and Success rate on the phone.
 */
export function listedInZaznamnik(
  code: string | null | undefined,
  box: Odevzdavarna,
  subjects: Record<string, { subjectId?: string }> | undefined
): boolean {
  return !!code && subjects?.[code]?.subjectId === box.courseId;
}

/**
 * Boxes the student handed in this period, open or closed, latest deadline
 * first. The sync also reads the previous period (its exam boxes stay open
 * across the turn), so a box of another period counts only while it is still
 * open. A row with no period (cached by an older build), or no known current
 * period, cannot be told apart and counts.
 */
export function submittedBoxes(boxes: Odevzdavarna[], now: number, obdobi: string | null) {
  return boxes
    .filter((b) => boxState(b) === 'confirmed')
    .filter((b) => !obdobi || !b.obdobi || b.obdobi === obdobi || isBoxOpen(b, now))
    .sort((a, b) => (boxDeadline(b)?.getTime() ?? 0) - (boxDeadline(a)?.getTime() ?? 0));
}

/** Whether the Subjects-screen card has anything to show: an open or a handed-in box. */
export function boxesSummaryShows(boxes: Odevzdavarna[], now: number, obdobi: string | null) {
  return splitBoxes(boxes, now).open.length > 0 || submittedBoxes(boxes, now, obdobi).length > 0;
}
