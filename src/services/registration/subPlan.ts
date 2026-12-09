import type { RegSubject } from '../../api/registration/types';

/**
 * Recognised exchange subjects (decision 19): `EXA-UP03`, `UP3`, or IS's
 * "Uznaný předmět …". IS lists them with a placeholder credit count; reIS
 * shows one row "po výjezdu" instead: nothing to pick before the stay.
 */
export function isExchange(s: Pick<RegSubject, 'code' | 'name'>): boolean {
  return /^(EXA-)?UP\d/i.test(s.code) || /^uznaný předmět/i.test(s.name.trim());
}

/** "EXA-UP03" and "05", for "EXA-UP03 až 05"; `last` null for one code. */
export function exchangeRange(subjects: Pick<RegSubject, 'code'>[]): {
  first: string;
  last: string | null;
} {
  const codes = subjects.map((s) => s.code).sort();
  const first = codes[0] ?? '';
  const end = codes[codes.length - 1] ?? '';
  if (codes.length < 2) return { first, last: null };
  let i = 0;
  while (i < first.length && first[i] === end[i] && !/\d/.test(first[i] ?? '')) i += 1;
  return { first, last: end.slice(i) };
}

/**
 * A specializace sub-plan's name, without its code, or null. Only a title
 * that says "specializace" counts: the one sub-plan seen in a registrace.pl
 * answer is a zaměření ("ZBOI Zaměření pro …"), and a specializace title has
 * not been seen yet (the spec's "Still unseen"). reIS shows it as IS has it
 * ("podle IS"), with no Změnit: IS records the specializace, not reIS.
 */
export function specializaceOf(subPlans: string[]): string | null {
  const title = subPlans.find((t) => /specializac/i.test(t));
  // "ZNDASU Specializace Datová analýza": the code and the word itself go.
  return title ? title.replace(/^\S+\s+/, '').replace(/^specializace:?\s*/i, '') : null;
}

/**
 * Whether a group is filtered by the student's zaměření (decision 9). Never a
 * specializace sub-plan's group: IS has already chosen those subjects, so the
 * ZameraniChooser must not open over them (mockup 7a: no Změnit).
 */
export function zameraniApplies(
  group: { subPlan: boolean },
  hasZamerani: boolean,
  specializace: string | null
): boolean {
  return hasZamerani && !(group.subPlan && specializace !== null);
}
