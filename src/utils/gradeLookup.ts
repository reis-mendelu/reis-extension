import type { CourseGrade } from '../types/documents';

/**
 * Picks the grade to show for a subject from the E-index grade history,
 * matched by predmet id (the live "vsechna_obdobi" page shifts columns, so the
 * text courseCode is unreliable — the syllabus-link predmetId is not).
 * Prefers a passing grade (letter A–E); otherwise the latest attempt.
 * Returns null when the subject has no grade entry.
 */
export function gradeForCourse(
  grades: CourseGrade[],
  predmetId: string,
  courseCode?: string
): CourseGrade | null {
  if (!predmetId && !courseCode) return null;
  const matches = grades.filter(
    (g) =>
      (!!predmetId && g.predmetId === predmetId) || (!!courseCode && g.courseCode === courseCode)
  );
  if (matches.length === 0) return null;
  const passing = matches.filter((g) => /^[A-E]$/.test(g.gradeLetter));
  const pool = passing.length ? passing : matches;
  return pool.reduce((best, g) => ((g.attempt ?? 0) >= (best.attempt ?? 0) ? g : best));
}

export type GradeBadge =
  | { kind: 'letter'; text: string; passed: boolean }
  | { kind: 'credited' }
  | { kind: 'completed' }
  /** A letterless result IS words as a failure; `of` its completion kind, if it says one. */
  | { kind: 'failed'; of: 'zap' | 'zak' | null };

/**
 * IS's positive words negated: "nezapočteno", "neúspěšně absolvován",
 * "neabsolvováno", "neukončeno". No such text is in any fixture, snapshot or
 * dev data; "Nezapočteno" is UIS's own word (the grading scale in the VŠE
 * syllabus fixture), the rest is the "ne" prefix on the words IS does print
 * ("započteno (zap)", "úspěšně absolvován (zak)"). Not `\b`: it stops at
 * diacritics.
 */
const NEGATED = /(^|[\s(])ne(započt|úspěšn|absolvov|ukonč)/;

/**
 * Maps a grade to a small badge. Graded exams show the A–F letter; no-letter
 * completions map to a word: zápočet -> credited, zakončení -> completed, and
 * a negated one -> failed, checked first so "nezapočteno (zap)" is never a ZAP.
 * (The live grade page has no reliable examType column, so we read the
 * completion kind from the parenthesised suffix of gradeText, e.g. "(zap)".)
 */
export function gradeBadge(grade: CourseGrade | null): GradeBadge | null {
  if (!grade) return null;
  if (/^[A-F]$/.test(grade.gradeLetter)) {
    return { kind: 'letter', text: grade.gradeLetter, passed: grade.gradeLetter !== 'F' };
  }
  const t = grade.gradeText.toLowerCase();
  const of = t.includes('(zap)') ? 'zap' : t.includes('(zak)') ? 'zak' : null;
  if (NEGATED.test(t)) return { kind: 'failed', of };
  if (of === 'zap') return { kind: 'credited' };
  if (of === 'zak') return { kind: 'completed' };
  return null;
}

/** Whether a badge is a failure: an F, or a negated zápočet/zakončení. */
export function isFailedBadge(badge: GradeBadge | null): boolean {
  return badge?.kind === 'failed' || (badge?.kind === 'letter' && !badge.passed);
}

/**
 * The badge's text: the letter, ZAP/ZAK, NEZAP/NEZAK, or IS's own word for a
 * failure that names no kind. One function, so both trees say the same thing.
 */
export function badgeText(badge: GradeBadge, gradeText: string, t: (key: string) => string) {
  switch (badge.kind) {
    case 'letter':
      return badge.text;
    case 'credited':
      return t('subjects.grade.credited');
    case 'completed':
      return t('subjects.grade.completed');
    case 'failed':
      return badge.of === 'zap'
        ? t('subjects.grade.notCredited')
        : badge.of === 'zak'
          ? t('subjects.grade.notCompleted')
          : gradeText.trim();
  }
}
