import type { StudyPlan } from '../../types/studyPlan';

export interface InProgress {
  code: string;
  name: string;
}

/** IS text compared loosely: case and runs of spaces never decide it. */
const norm = (s: string) => s.toLocaleLowerCase('cs').replace(/\s+/g, ' ').trim();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A code as a whole word, so EBC-AL never matches inside EBC-ALG. */
const hasCode = (text: string, code: string) =>
  code.trim() !== '' && new RegExp(`(^|[^\\w-])${escape(code)}($|[^\\w-])`, 'i').test(text);

/** Subjects the student takes this semester and has not passed yet. */
export function takingNow(plan: StudyPlan | null): InProgress[] {
  if (!plan) return [];
  return plan.blocks
    .flatMap((b) => b.groups)
    .flatMap((g) => g.subjects)
    .filter((s) => s.isEnrolled && !s.isFulfilled)
    .map((s) => ({ code: s.code, name: s.name }));
}

/**
 * The prerequisite a red row waits on, when the student is taking it right now:
 * IS marks the row "Nesplněn" until it is passed, which is normal (Dominik,
 * 9 Dec: EBC-WAF after Vývoj webových aplikací). Only when every reason names a
 * subject in progress, by name or by code; any other reason keeps IS's words, red.
 */
export function prereqInProgress(
  reasons: string[],
  /** From the Czech plan: IS words its reasons in Czech whatever the app's language. */
  inProgress: InProgress[],
  /** The same subjects in the app's language, for the name shown; matched by code. */
  display: InProgress[] = inProgress
): string | null {
  if (reasons.length === 0) return null;
  const found: string[] = [];
  for (const reason of reasons) {
    const hit = inProgress.find(
      (s) =>
        (s.name.trim() !== '' && norm(reason).includes(norm(s.name))) || hasCode(reason, s.code)
    );
    if (!hit) return null;
    const name = display.find((d) => d.code === hit.code)?.name || hit.name;
    if (!found.includes(name)) found.push(name);
  }
  return found.join(', ');
}
