import { describe, expect, it } from 'vitest';
import { homeFaculty, ownFacultyFirst } from '../homeFaculty';
import type { ArchRow, PlanGroups, RegSubject } from '../../../api/registration/types';

const s = (code: string, faculty: string | null) => ({ code, faculty }) as unknown as RegSubject;
const codes = (list: RegSubject[]) => list.map((x) => x.code);

describe('ownFacultyFirst', () => {
  const hits = [s('z1', 'ZF'), s('c1', 'CSA'), s('p1', 'PEF'), s('z2', 'ZF'), s('n', null)];

  it("puts the home faculty first and keeps IS's order otherwise, dropping nothing", () => {
    expect(codes(ownFacultyFirst(hits, 'PEF'))).toEqual(['p1', 'z1', 'c1', 'z2', 'n']);
  });

  it('leaves the list as IS gave it when the home faculty is unknown', () => {
    expect(codes(ownFacultyFirst(hits, null))).toEqual(['z1', 'c1', 'p1', 'z2', 'n']);
  });
});

describe('homeFaculty', () => {
  const arch = (faculty: string, required: boolean) => ({ faculty, required }) as ArchRow;
  const page = (rows: ArchRow[]) => ({ windows: [], arch: rows, messages: [], predaneObdobi: '' });
  const plan = { groups: [{ subjects: [s('x', 'AF')] }] } as unknown as PlanGroups;

  it('is the faculty of a subject IS registered itself', () => {
    expect(homeFaculty({ page: page([arch('CSA', false), arch('PEF', true)]), plan })).toBe('PEF');
  });

  it("falls back to the plan's first subject, then to nothing", () => {
    expect(homeFaculty({ page: page([arch('CSA', false)]), plan })).toBe('AF');
    expect(homeFaculty({ page: null, plan: null })).toBeNull();
  });
});
