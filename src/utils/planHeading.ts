import { isUntitledPlan } from '../api/studyPlanHeading';

/**
 * What heads the student's plan: IS's own "B-OI - ZS 2025/2026" when the plan
 * page printed it, else the same words built from the programme and semester
 * IS names in its page header (userProgramme, userSemester). Some MENDELU
 * plan pages print no heading (a PEF Finance student saw "Study Plan",
 * December 2026); the programme is still known. Null when nothing names it,
 * and each tree shows its own words then.
 */
export function planHeading(
  planTitle: string | null | undefined,
  programme: string | null | undefined,
  semester: string | null | undefined
): string | null {
  if (!isUntitledPlan(planTitle)) return planTitle!;
  if (!programme) return null;
  return semester ? `${programme} - ${semester}` : programme;
}
