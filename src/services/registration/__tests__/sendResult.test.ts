import { describe, expect, it } from 'vitest';
import { sendResult } from '../sendResult';
import { archStatus, sortByStatus } from '../archStatus';
import type { ArchRow } from '../../../api/registration/types';
import type { GroupNeed } from '../requirements';

const row = (code: string, patch: Partial<ArchRow> = {}): ArchRow => ({
  code,
  name: `Name ${code}`,
  subjectId: code,
  faculty: 'PEF',
  required: false,
  credits: 5,
  insertedAt: '',
  limit: 40,
  rank: 10,
  rowId: code,
  met: true,
  reasons: [],
  exemption: null,
  ...patch,
});
const over = (code: string) =>
  row(code, { rank: 52, met: false, reasons: ['Překročen limit přihlášených.'] });
const need = (index: number, codes: string[], missing: number): GroupNeed =>
  ({
    index,
    group: { subjects: codes.map((code) => ({ code })) },
    unit: 'subjects',
    min: 1,
    have: 0,
    done: 0,
    picked: 0,
    missing,
    known: true,
    dueNow: true,
    tone: missing ? 'short' : 'met',
    wholeOrdinal: null,
    coveredByCurrent: null,
    compulsoryMissing: [],
  }) as unknown as GroupNeed;

describe('sendResult (P3b)', () => {
  const arch = [row('A'), row('B'), over('C'), row('REQ', { required: true })];
  const added = ['Name A', 'Name B', 'Name C'];

  it('splits what the send got in: in the limit, over it, refused', () => {
    const r = sendResult({
      added,
      refused: [{ code: 'D', name: 'Name D', reason: 'IS reason' }],
      arch,
      needs: [],
    });
    expect(r.ok.map((a) => a.code)).toEqual(['A', 'B']);
    expect(r.over.map((a) => a.code)).toEqual(['C']);
    expect(r.sent).toBe(4);
    expect(r.inIs).toBe(3);
  });

  it('to-dos: over the limit first, then refusals, then what is still missing', () => {
    const r = sendResult({
      added,
      refused: [{ code: 'D', name: 'Name D', reason: 'IS reason' }],
      arch,
      needs: [need(1, ['D', 'E'], 1), need(2, ['F'], 1)],
    });
    expect(r.todos.map((t) => t.kind)).toEqual(['overLimit', 'refused', 'missing']);
    const refused = r.todos[1];
    expect(refused?.kind === 'refused' && refused.group).toBe(1);
    expect(refused?.kind === 'refused' && refused.needed).toBe(true);
    // Group 1 is explained by the refusal: only group 2 is a to-do of its own.
    const missing = r.todos[2];
    expect(missing?.kind === 'missing' && missing.need.index).toBe(2);
  });

  it('a refused subject of a group IS calls met: nothing is missing because of it', () => {
    const r = sendResult({
      added: [],
      refused: [{ code: 'D', name: 'D', reason: 'r' }],
      arch: [],
      needs: [need(1, ['D'], 0)],
    });
    expect(r.todos).toEqual([
      {
        kind: 'refused',
        refused: { code: 'D', name: 'D', reason: 'r' },
        group: 1,
        needed: false,
        optional: true,
      },
    ]);
  });

  it('a refused subject IS gives no number for: neither needed nor optional is claimed', () => {
    const outside = sendResult({
      added: [],
      refused: [{ code: 'X', name: 'X', reason: 'r' }],
      arch: [],
      needs: [need(1, ['D'], 0)],
    }).todos[0];
    expect(outside).toMatchObject({ group: null, needed: false, optional: false });
    const unknown = { ...need(1, ['D'], 0), known: false, tone: null } as GroupNeed;
    const r = sendResult({
      added: [],
      refused: [{ code: 'D', name: 'D', reason: 'r' }],
      arch: [],
      needs: [unknown],
    });
    expect(r.todos[0]).toMatchObject({ needed: false, optional: false });
  });
});

describe('archStatus (P4, rule 8: no queue places)', () => {
  it('reads each row as IS states it', () => {
    expect(archStatus(row('A'))).toBe('inIs');
    expect(archStatus(over('C'))).toBe('overLimit');
    const ex = (kind: string) => ({ kind, label: '', sentOn: null }) as ArchRow['exemption'];
    expect(archStatus({ ...over('C'), exemption: ex('waiting') })).toBe('waiting');
    expect(archStatus({ ...over('C'), exemption: ex('rejected') })).toBe('rejected');
    expect(archStatus({ ...over('C'), exemption: ex('approved') })).toBe('inIs');
    expect(archStatus({ ...over('C'), pending: true })).toBe('waiting');
    expect(archStatus(row('P', { met: false, reasons: ['Nesplněné prerekvizity.'] }))).toBe(
      'isReason'
    );
  });

  it('puts what needs the student first', () => {
    const ex = { kind: 'rejected', label: '', sentOn: null } as ArchRow['exemption'];
    const rows = [row('A'), { ...over('R'), exemption: ex }, over('C'), row('B')];
    expect(sortByStatus(rows).map((r) => r.code)).toEqual(['R', 'C', 'A', 'B']);
  });
});
