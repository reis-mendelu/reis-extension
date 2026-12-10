import type { ArchRow, RegSubject } from '../../api/registration/types';
import type { GroupNeed } from './requirements';
import { isExchange } from './subPlan';

export interface PathRow {
  code: string;
  name: string;
  /** In IS's arch (✓), or a pick waiting to be sent (clock). */
  state: 'inIs' | 'waiting';
  credits: number;
}

export type PathNode =
  | { type: 'done' }
  | { type: 'ring'; have: number; min: number }
  /** No count to show (optional, or IS gave no number): a dashed plus, never a check. */
  | { type: 'plus' };

export interface PathItem {
  key: string;
  kind: 'group' | 'sport' | 'extra';
  need: GroupNeed | null;
  node: PathNode;
  rows: PathRow[];
  /** The first group still missing something ("teď"). */
  now: boolean;
}

interface Input {
  needs: GroupNeed[];
  arch: ArchRow[];
  picks: RegSubject[];
  /** The CSA sports among the arch and the picks: they go on the Sport card. */
  sportCodes: Set<string>;
}

const isOpen = (n: GroupNeed) => n.missing > 0 && n.dueNow && !n.coveredByCurrent;

function nodeOf(n: GroupNeed): PathNode {
  // A check only where IS's own number says the group is met (or a current subject fills it).
  if (n.coveredByCurrent || n.tone === 'met' || n.tone === 'ok') return { type: 'done' };
  if (n.min === null) return { type: 'plus' };
  return { type: 'ring', have: n.have, min: n.min };
}

/**
 * Výběr as a path (mockup P1a): one card per group IS sets for the semester,
 * then Sport and Navíc. Each lists what IS has (✓) and what waits (clock);
 * the first group still missing something is the one "teď".
 */
export function choosePath({ needs, arch, picks, sportCodes }: Input): PathItem[] {
  const archRow = (a: ArchRow): PathRow => ({
    code: a.code,
    name: a.name,
    state: 'inIs',
    credits: a.credits,
  });
  const pickRow = (p: RegSubject): PathRow => ({
    code: p.code,
    name: p.name,
    state: 'waiting',
    credits: p.credits,
  });
  const archCodes = new Set(arch.map((a) => a.code));
  const waiting = picks.filter((p) => !archCodes.has(p.code));
  const inGroups = new Set(needs.flatMap((n) => n.group.subjects.map((s) => s.code)));
  const first = needs.find(isOpen);

  const groups = needs.map((n): PathItem => {
    const codes = new Set(n.group.subjects.filter((s) => !isExchange(s)).map((s) => s.code));
    return {
      key: `g${n.index}`,
      kind: 'group',
      need: n,
      node: nodeOf(n),
      rows: [
        ...arch.filter((a) => codes.has(a.code)).map(archRow),
        ...waiting.filter((p) => codes.has(p.code)).map(pickRow),
      ],
      now: n === first,
    };
  });
  const sport = [
    ...arch.filter((a) => sportCodes.has(a.code)).map(archRow),
    ...waiting.filter((p) => sportCodes.has(p.code)).map(pickRow),
  ];
  const extra = (code: string) => !inGroups.has(code) && !sportCodes.has(code);
  return [
    ...groups,
    {
      key: 'sport',
      kind: 'sport',
      need: null,
      node: sport.length ? { type: 'done' } : { type: 'plus' },
      rows: sport,
      now: false,
    },
    {
      key: 'extra',
      kind: 'extra',
      need: null,
      node: { type: 'plus' },
      rows: [
        // Every subject IS has outside the groups, a povinný repeat (EBC-AOS) too:
        // it has to be seen to be removed.
        ...arch.filter((a) => extra(a.code)).map(archRow),
        ...waiting.filter((p) => extra(p.code)).map(pickRow),
      ],
      now: false,
    },
  ];
}
