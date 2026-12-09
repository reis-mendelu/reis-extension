export interface SubjectStatus {
  id: string;
  code: string;
  name: string;
  credits: number;
  type: string;
  isEnrolled: boolean;
  isFulfilled: boolean;
  enrollmentCount: number;
  fulfillmentDate?: string;
  rawStatusText: string;
}

export interface SubjectGroup {
  name: string;
  statusDescription: string;
  subjects: SubjectStatus[];
  /** The school's own name for the group, where IS prints one before the heading
   *  (VŠE's InSIS: "oSZ - Předměty státní závěrečné zkoušky (t: 1)"). MENDELU has none. */
  label?: string;
  /** The rest of the group's catalogue, subjects not in `subjects`, where IS
   *  prints it apart from the studied ones (VŠE's InSIS: the `predmety_vse` rows
   *  behind "Zobrazit všechny předměty skupiny"). Absent on MENDELU, whose plan
   *  is the whole catalogue, and on a group with nothing more to pick. */
  options?: SubjectStatus[];
  /** Minimum number of subjects required from this group (parsed from "min. N př."). */
  minCount?: number;
  /** Minimum total credits required from this group (parsed from "min. N kr."). */
  minCredits?: number;
}

export interface SemesterBlock {
  title: string;
  groups: SubjectGroup[];
  isWholePlanPool?: boolean;
}

export interface ZamerangSubjectRef {
  code: string;
  name: string;
}

export interface Zamerani {
  name: string;
  subjects: ZamerangSubjectRef[];
  description?: string;
}

export interface StudyPlan {
  title: string;
  isFulfilled: boolean;
  creditsAcquired: number;
  creditsRequired: number;
  blocks: SemesterBlock[];
  zameranis?: Zamerani[];
  /** Minimum number of zaměření the student must complete during the program (e.g. 2). */
  zameraniMinimum?: number;
  /**
   * Rules IS states only in the plan's comment, verbatim (N-DESG: "aspoň
   * jeden předmět v AJ"). Absent when the comment states no elective rule.
   */
  comment?: { elective: string[] };
}

export interface DualLanguageStudyPlan {
  cz: StudyPlan;
  en: StudyPlan;
}

export interface SemesterStats {
  enrolledCredits: number;
  earnedCredits: number;
  unearnedCredits: number;
  completedSubjects: number;
  gpa: number;
  gpaWithFails: number;
}

export interface StudyStats {
  currentSemester: SemesterStats;
  previousSemester: SemesterStats | null;
  totalEarnedCredits: number;
  creditsLastTwoPeriods: number;
  repeatedSubjects: number;
  registrationVouchersInitial: number;
  registrationVouchersCurrent: number;
  gpaTotal: number;
  weightedGpaTotal: number;
}

/** Percentile standing from the E-index "Srovnání studijních výsledků" page (Mode 3). */
export interface StudyComparison {
  /** Your position in the cohort, e.g. 34. */
  rank: number;
  /** Cohort size, e.g. 549. */
  total: number;
  /** IS "Percentil" = rank/total*100 (lower is better). */
  percentile: number;
  /** Your study-average ("Průměr", Czech scale, lower is better). */
  gpa: number;
  /** The next-better average ahead of you ("Nejbližší lepší průměr"). */
  nextBetterGpa: number;
}

export function isDualLanguageStudyPlan(val: unknown): val is DualLanguageStudyPlan {
  return (
    val !== null &&
    typeof val === 'object' &&
    'cz' in (val as Record<string, unknown>) &&
    'en' in (val as Record<string, unknown>)
  );
}
