import { describe, it, expect, vi } from 'vitest';

vi.mock('../../src/utils/userParams', () => ({
  getUserParams: vi.fn().mockResolvedValue({ studium: 'S', obdobi: 'O' }),
}));
vi.mock('../../src/injector/dataFetchers', () => ({ fetchFullSemesterSchedule: vi.fn() }));
vi.mock('../../src/api/exams', () => ({ fetchDualLanguageExams: vi.fn() }));
vi.mock('../../src/api/subjects', () => ({ fetchDualLanguageSubjects: vi.fn() }));
vi.mock('../../src/api/studyPlan', () => ({ fetchDualLanguageStudyPlan: vi.fn() }));
// Only fetchSyllabus is replaced: the failure sentinel stays the real one, so
// the test follows src/api/syllabus.ts if it ever changes.
vi.mock('../../src/api/syllabus', async (orig) => ({
  ...(await orig<typeof import('../../src/api/syllabus')>()),
  fetchSyllabus: vi.fn(),
}));
vi.mock('../../src/api/successRate', () => ({ fetchSubjectSuccessRates: vi.fn() }));
vi.mock('../../src/api/gradeHistory', () => ({ fetchGradeHistory: vi.fn() }));
vi.mock('../../src/api/odevzdavarny', () => ({ fetchOdevzdavarny: vi.fn() }));
vi.mock('../../src/api/zaznamnik', () => ({ fetchSubjectZaznamnik: vi.fn() }));
vi.mock('../files', () => ({ listFolderFiles: vi.fn(), readDokServerFile: vi.fn() }));

import { TOOLS } from '../tools';
import { getUserParams } from '../../src/utils/userParams';
import { fetchOdevzdavarny } from '../../src/api/odevzdavarny';
import { fetchGradeHistory } from '../../src/api/gradeHistory';
import { fetchDualLanguageSubjects } from '../../src/api/subjects';
import { fetchDualLanguageStudyPlan } from '../../src/api/studyPlan';
import { listFolderFiles } from '../files';
import { fetchSubjectZaznamnik } from '../../src/api/zaznamnik';
import { fetchFullSemesterSchedule } from '../../src/injector/dataFetchers';
import { fetchSyllabus, SYLLABUS_FETCH_FAILED } from '../../src/api/syllabus';

const ctx = { fetch: vi.fn() as unknown as typeof fetch };
const tool = (name: string) => {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) throw new Error(`no tool ${name}`);
  return t;
};

describe('TOOLS', () => {
  it('has exactly the eleven tools and no generic page fetch', () => {
    expect(TOOLS.map((t) => t.name).sort()).toEqual([
      'mendelu_assignments',
      'mendelu_exams',
      'mendelu_grades',
      'mendelu_points',
      'mendelu_read_file',
      'mendelu_schedule',
      'mendelu_study_plan',
      'mendelu_subject_files',
      'mendelu_subjects',
      'mendelu_success_rates',
      'mendelu_syllabus',
    ]);
  });

  it('fills the student study context so the model never passes it', async () => {
    vi.mocked(fetchGradeHistory).mockResolvedValue({ grades: [] } as never);
    await tool('mendelu_grades').run({}, ctx);
    expect(fetchGradeHistory).toHaveBeenCalledWith('S', 'O');
  });

  it('fails clearly when IS names no active study', async () => {
    vi.mocked(getUserParams).mockResolvedValueOnce(null);
    await expect(tool('mendelu_grades').run({}, ctx)).rejects.toThrow(/active study/);
  });

  it('strips upload links from assignments', async () => {
    vi.mocked(fetchOdevzdavarny).mockResolvedValue({
      assignments: [
        {
          courseId: '1',
          courseNameCs: 'A',
          courseNameEn: 'A',
          name: 'HW1',
          type: 't',
          deadline: 'd',
          odevzdavarnaId: '9',
          fileCount: 0,
          uploadUrl: 'https://is.mendelu.cz/x',
        },
      ],
      lastFetched: 0,
      periods: [],
    });
    const out = (await tool('mendelu_assignments').run({}, ctx)) as {
      assignments: Record<string, unknown>[];
    };
    expect(out.assignments[0]).toMatchObject({ name: 'HW1', deadline: 'd' });
    expect(out.assignments[0]).not.toHaveProperty('uploadUrl');
    expect(out.assignments[0]).not.toHaveProperty('odevzdavarnaId');
  });

  it("passes on the teacher's instructions (Pokyny) where a box has them", async () => {
    const base = {
      courseId: '1',
      courseNameCs: 'A',
      courseNameEn: 'A',
      type: 't',
      deadline: 'd',
      fileCount: 0,
      uploadUrl: 'https://is.mendelu.cz/x',
    };
    vi.mocked(fetchOdevzdavarny).mockResolvedValue({
      assignments: [
        { ...base, name: 'Projects', odevzdavarnaId: '1', instructions: 'PDF, three days before.' },
        { ...base, name: 'HW', odevzdavarnaId: '2' },
      ],
      lastFetched: 0,
      periods: [],
    });
    const out = (await tool('mendelu_assignments').run({}, ctx)) as {
      assignments: Record<string, unknown>[];
    };
    expect(out.assignments[0]).toMatchObject({ instructions: 'PDF, three days before.' });
    expect(out.assignments[1]).not.toHaveProperty('instructions');
    expect(tool('mendelu_assignments').description).toContain('instructions');
  });

  describe('assignments: uploaded is not handed in', () => {
    const box = (over: Record<string, unknown>) => ({
      courseId: '1',
      courseNameCs: 'A',
      courseNameEn: 'A',
      name: 'HW',
      type: 't',
      deadline: '01.01.2099 12:00',
      odevzdavarnaId: '9',
      fileCount: 0,
      uploadUrl: 'https://is.mendelu.cz/x',
      ...over,
    });
    const run = async (rows: Record<string, unknown>[]) => {
      vi.mocked(fetchOdevzdavarny).mockResolvedValue({
        assignments: rows,
        lastFetched: 0,
        periods: [],
      } as never);
      const out = (await tool('mendelu_assignments').run({}, ctx)) as {
        assignments: Record<string, unknown>[];
      };
      return out.assignments;
    };

    it('says an open box with files is uploaded but NOT confirmed in IS', async () => {
      const [row] = await run([box({ section: 'open', fileCount: 2 })]);
      expect(row).toMatchObject({ submission: 'uploaded_not_confirmed', fileCount: 2 });
      expect(String(row?.submissionNote)).toMatch(/NOT confirmed/);
      expect(String(row?.submissionNote)).toMatch(/confirm/i);
    });

    it('says files in a closed box were never confirmed, without asking to confirm', async () => {
      const [row] = await run([box({ section: 'closed', isOpen: false, fileCount: 1 })]);
      expect(row).toMatchObject({ submission: 'uploaded_not_confirmed' });
      expect(String(row?.submissionNote)).toMatch(/closed/i);
      expect(String(row?.submissionNote)).not.toMatch(/must open the box in IS and confirm/);
    });

    it('calls only a box in the submitted section handed in', async () => {
      const [row] = await run([box({ section: 'submitted', fileCount: 1 })]);
      expect(row).toMatchObject({ submission: 'handed_in' });
      expect(row).not.toHaveProperty('submissionNote');
    });

    it('reads an empty box as nothing uploaded', async () => {
      const [row] = await run([box({ section: 'open', fileCount: 0 })]);
      expect(row).toMatchObject({ submission: 'nothing_uploaded' });
    });

    it('keeps reading a row with no section by its files', async () => {
      const [row] = await run([box({ fileCount: 1 })]);
      expect(row).toMatchObject({ submission: 'handed_in' });
    });

    it('describes the two-step submission instead of "files handed in"', () => {
      const d = tool('mendelu_assignments').description;
      expect(d).not.toMatch(/files handed in/);
      expect(d).toMatch(/NOT confirmed/);
      expect(d).toMatch(/submitted/);
    });
  });

  it('resolves a subject code to its folder before listing files', async () => {
    vi.mocked(fetchDualLanguageSubjects).mockResolvedValue({
      subjects: {
        data: { 'EBC-PS': { folderUrl: 'https://is.mendelu.cz/auth/dok_server/slozka.pl?id=5' } },
      },
    } as never);
    vi.mocked(listFolderFiles).mockResolvedValue([]);
    await tool('mendelu_subject_files').run({ code: 'EBC-PS' }, ctx);
    expect(listFolderFiles).toHaveBeenCalledWith(
      'https://is.mendelu.cz/auth/dok_server/slozka.pl?id=5'
    );
    await expect(tool('mendelu_subject_files').run({ code: 'NOPE' }, ctx)).rejects.toThrow(
      /not enrolled/
    );
  });

  it("reads one subject's Záznamník points by its subject id", async () => {
    vi.mocked(fetchDualLanguageSubjects).mockResolvedValue({
      subjects: { data: { 'EBC-PS': { subjectCode: 'EBC-PS', subjectId: '164074' } } },
    } as never);
    vi.mocked(fetchSubjectZaznamnik).mockResolvedValue({
      ph: { sections: [{ label: 'Cvičení', arches: [] }], fetchedAt: 1 },
      vt: { tests: [], fetchedAt: 1 },
    });
    expect(await tool('mendelu_points').run({ code: 'EBC-PS' }, ctx)).toEqual({
      continuousAssessment: [{ label: 'Cvičení', arches: [] }],
      tests: [],
    });
    expect(fetchSubjectZaznamnik).toHaveBeenCalledWith('S', 'O', '164074');
    await expect(tool('mendelu_points').run({ code: 'NOPE' }, ctx)).rejects.toThrow(/not enrolled/);
    vi.mocked(fetchSubjectZaznamnik).mockResolvedValue(null);
    await expect(tool('mendelu_points').run({ code: 'EBC-PS' }, ctx)).rejects.toThrow(
      /did not return your points/
    );
  });

  it('hides internal fields from the subject list', async () => {
    vi.mocked(fetchDualLanguageSubjects).mockResolvedValue({
      subjects: {
        data: { X: { subjectCode: 'X', folderUrl: 'u', autoHref: null, fetchedAt: 't' } },
      },
    } as never);
    expect(await tool('mendelu_subjects').run({}, ctx)).toEqual([{ subjectCode: 'X' }]);
  });

  it('returns one language of dual-language data', async () => {
    vi.mocked(fetchDualLanguageStudyPlan).mockResolvedValue({ cz: 'plán', en: 'plan' } as never);
    expect(await tool('mendelu_study_plan').run({ lang: 'en' }, ctx)).toBe('plan');
    expect(await tool('mendelu_study_plan').run({}, ctx)).toBe('plán');
  });

  it('reports a failed IS fetch instead of an empty answer', async () => {
    vi.mocked(fetchDualLanguageSubjects).mockResolvedValue(null);
    await expect(tool('mendelu_subjects').run({}, ctx)).rejects.toThrow(
      /did not return your subjects/
    );
    vi.mocked(fetchGradeHistory).mockResolvedValue(null);
    await expect(tool('mendelu_grades').run({}, ctx)).rejects.toThrow(/did not return your grades/);
    vi.mocked(fetchSyllabus).mockResolvedValue({
      requirementsText: SYLLABUS_FETCH_FAILED,
      requirementsTable: [],
    } as never);
    await expect(tool('mendelu_syllabus').run({ predmet: '1' }, ctx)).rejects.toThrow(
      /did not return this syllabus/
    );
    vi.mocked(fetchFullSemesterSchedule).mockResolvedValue(null as never);
    await expect(tool('mendelu_schedule').run({}, ctx)).rejects.toThrow(
      /did not return your timetable/
    );
    vi.mocked(fetchDualLanguageStudyPlan).mockResolvedValue(null);
    await expect(tool('mendelu_study_plan').run({}, ctx)).rejects.toThrow(
      /did not return your study plan/
    );
    vi.mocked(fetchOdevzdavarny).mockResolvedValue(null as never);
    await expect(tool('mendelu_assignments').run({}, ctx)).rejects.toThrow(
      /did not return your submission boxes/
    );
  });

  it('returns an empty timetable window as an empty list', async () => {
    vi.mocked(fetchFullSemesterSchedule).mockResolvedValue([] as never);
    expect(
      await tool('mendelu_schedule').run({ from: '2026-10-10', to: '2026-10-11' }, ctx)
    ).toEqual([]);
  });

  it('describes every tool as read-only', () => {
    for (const t of TOOLS) expect(t.description, t.name).toMatch(/Read-only/);
  });
});
