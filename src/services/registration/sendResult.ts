import { isOverLimit } from '../../api/registration/exemption';
import type { ArchRow } from '../../api/registration/types';
import type { RegRefused } from '../../store/slices/registration/registrationTypes';
import { stillMissing, type GroupNeed } from './requirements';

export type ResultTodo =
  | { kind: 'overLimit'; row: ArchRow }
  /** `group`: the plan group it belongs to, so Vybrat jiný opens that group's screen. */
  /** `needed`: IS says its group still lacks it; `optional`: IS says the group is met. Neither: IS gave no number, so nothing is said. */
  | {
      kind: 'refused';
      refused: RegRefused;
      group: number | null;
      needed: boolean;
      optional: boolean;
    }
  | { kind: 'missing'; need: GroupNeed };

export interface SendResultView {
  /** In IS and within the limit. */
  ok: ArchRow[];
  /** In IS but over the limit: a žádost o výjimku is the way in. */
  over: ArchRow[];
  /** Subjects this send was about: what got in plus what IS refused. */
  sent: number;
  inIs: number;
  /** "Zbývají ti N věci", numbered in this order. */
  todos: ResultTodo[];
}

/**
 * The result of a send (P3b): the donut's three parts and the numbered to-dos.
 * `added` holds names (the slice's own record of the send); the arch is read
 * again after it, so what got in is matched there.
 */
export function sendResult(input: {
  added: readonly string[];
  refused: readonly RegRefused[];
  arch: readonly ArchRow[];
  needs: readonly GroupNeed[] | null;
}): SendResultView {
  const got = input.arch.filter((a) => input.added.includes(a.name));
  const over = got.filter((a) => isOverLimit(a, a.limit, a.rank));
  const ok = got.filter((a) => !over.includes(a));
  const needs = input.needs ?? [];
  const missing = stillMissing([...needs]);
  const groupOf = (code: string) => groupOfCode(needs, code);

  const refused: ResultTodo[] = input.refused.map((r) => {
    const group = groupOf(r.code);
    const need = needs.find((n) => n.index === group);
    const needed = group !== null && missing.some((m) => m.index === group);
    return {
      kind: 'refused',
      refused: r,
      group,
      needed,
      optional: !needed && need?.known === true && need.missing === 0,
    };
  });
  const explained = new Set(refused.map((t) => (t.kind === 'refused' ? t.group : null)));
  return {
    ok,
    over,
    sent: got.length + input.refused.length,
    inIs: got.length,
    todos: [
      ...over.map((row): ResultTodo => ({ kind: 'overLimit', row })),
      ...refused,
      ...missing
        .filter((need) => !explained.has(need.index))
        .map((need): ResultTodo => ({ kind: 'missing', need })),
    ],
  };
}

/** The plan group a subject belongs to, so Vybrat jiný opens that group's screen. */
export function groupOfCode(needs: readonly GroupNeed[] | null, code: string): number | null {
  return needs?.find((n) => n.group.subjects.some((s) => s.code === code))?.index ?? null;
}
