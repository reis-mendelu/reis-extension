import { describe, expect, it } from 'vitest';
import { archStatus, sortByStatus } from '../archStatus';
import type { ArchRow } from '../../../api/registration/types';

const row = (patch: Partial<ArchRow> = {}): ArchRow => ({
  code: 'WGD',
  name: 'Webová grafika',
  subjectId: '1',
  faculty: 'PEF',
  required: false,
  credits: 5,
  insertedAt: '',
  limit: 40,
  rank: 12,
  rowId: 'r-1',
  met: true,
  reasons: [],
  exemption: null,
  ...patch,
});

/**
 * "✓ v IS" is IS's Splněn icon and nothing else. A Stav icon reIS does not
 * know (met: null) is not a success: it says nothing.
 */
describe('archStatus', () => {
  it('in IS only when IS shows Splněn', () => {
    expect(archStatus(row({ met: true }))).toBe('inIs');
  });

  it('a Stav reIS cannot read is unknown, not "✓ v IS"', () => {
    expect(archStatus(row({ met: null }))).toBe('unknown');
  });

  it('an approved žádost is in IS whatever the icon', () => {
    const approved = { kind: 'approved', label: '', sentOn: null } as const;
    expect(archStatus(row({ met: null, exemption: approved }))).toBe('inIs');
  });

  it('sorts unknown rows among the rest, never to the top', () => {
    const rows = [row({ code: 'A', met: null }), row({ code: 'B', met: true })];
    expect(sortByStatus(rows).map((r) => r.code)).toEqual(['A', 'B']);
    const over = row({ code: 'C', met: false, rank: 52, reasons: ['Překročen limit.'] });
    expect(sortByStatus([...rows, over])[0]?.code).toBe('C');
  });
});
