import { enrichExamsWithDurations } from './examDurations';
import { resolveBlockReasons, applyBlockReasons } from './examBlockReasons';
import type { ExamSubject } from '../../types/exams';

/**
 * Everything the exam list gets from IS's per-term pages after it syncs: each
 * term's length (examDurations) and, for a term the student cannot sign up
 * for, IS's reason (examBlockReasons). The two run side by side, each inside
 * its own 20 s budget, so a slow IS costs one budget, not two.
 */
export async function enrichExams(
  exams: ExamSubject[],
  cachedExams: ExamSubject[],
  studiumId: string,
  obdobiId: string
): Promise<ExamSubject[]> {
  const [withDurations, reasons] = await Promise.all([
    enrichExamsWithDurations(exams, cachedExams, studiumId, obdobiId),
    resolveBlockReasons(exams, cachedExams),
  ]);
  return applyBlockReasons(withDurations, reasons);
}
