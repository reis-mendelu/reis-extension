import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * The extension reads IS's Neukončené předměty (registrace.pl, a GET) once a
 * day and hands them to the iframe, as the phone's own daily read of the same
 * page does. An empty list is an answer (the student re-enrolled the subject);
 * a failed read keeps what was read before.
 */
const api = {
  subjects: vi.fn(),
  exams: vi.fn(),
  schedule: vi.fn(),
  studyPlan: vi.fn(),
  pastSubjects: vi.fn(),
  studyStats: vi.fn(),
  studyComparison: vi.fn(),
  cvicneTests: vi.fn(),
  odevzdavarny: vi.fn(),
  files: vi.fn(),
  syllabus: vi.fn(),
  zaznamnik: vi.fn(),
  groupIds: vi.fn(),
  classmates: vi.fn(),
  unfinished: vi.fn(),
};

vi.mock('../../api/registration/fetchUnfinished', () => ({
  fetchUnfinished: (...a: unknown[]) => api.unfinished(...a),
}));
vi.mock('../../api/subjects', () => ({
  fetchDualLanguageSubjects: (...a: unknown[]) => api.subjects(...a),
}));
vi.mock('../../api/exams', () => ({
  fetchDualLanguageExams: (...a: unknown[]) => api.exams(...a),
}));
vi.mock('../dataFetchers', () => ({
  fetchFullSemesterSchedule: (...a: unknown[]) => api.schedule(...a),
}));
vi.mock('../../api/studyPlan', () => ({
  fetchDualLanguageStudyPlan: (...a: unknown[]) => api.studyPlan(...a),
}));
vi.mock('../../api/pastSubjects', () => ({
  fetchDualLanguagePastSubjects: (...a: unknown[]) => api.pastSubjects(...a),
}));
vi.mock('../../api/studyStats', () => ({
  fetchStudyStats: (...a: unknown[]) => api.studyStats(...a),
}));
vi.mock('../../api/studyComparison', () => ({
  fetchStudyComparison: (...a: unknown[]) => api.studyComparison(...a),
}));
vi.mock('../../services/sync/syncCvicneTests', () => ({
  syncCvicneTests: (...a: unknown[]) => api.cvicneTests(...a),
}));
vi.mock('../../services/sync/syncOdevzdavarny', () => ({
  syncOdevzdavarny: (...a: unknown[]) => api.odevzdavarny(...a),
}));
vi.mock('../../api/documents', () => ({
  fetchFilesFromFolder: (...a: unknown[]) => api.files(...a),
}));
vi.mock('../../api/syllabus', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/syllabus')>()),
  fetchSyllabus: (...a: unknown[]) => api.syllabus(...a),
}));
vi.mock('../../services/sync/syncZaznamnik', () => ({
  syncZaznamnik: (...a: unknown[]) => api.zaznamnik(...a),
}));
vi.mock('../../api/classmates', () => ({
  fetchSeminarGroupIds: (...a: unknown[]) => api.groupIds(...a),
  fetchClassmates: (...a: unknown[]) => api.classmates(...a),
}));
vi.mock('../../utils/userParams', () => ({
  getUserParams: async () => ({ studium: 'st1', obdobi: 'ob1' }),
}));
vi.mock('../iframeManager', () => ({ sendToIframe: vi.fn() }));
vi.mock('../../services/sync/mergePastSubjects', () => ({ mergePastSubjects: vi.fn() }));
vi.mock('../../services/sync/syncPastSemesters', () => ({
  syncPastSemesters: vi.fn(async () => {}),
}));
vi.mock('../../services/storage/IndexedDBService', () => ({
  IndexedDBService: { get: vi.fn(async () => undefined), set: vi.fn(async () => {}) },
}));

const LESSONS = [{ id: 'l1' }];

function primeResponses() {
  api.subjects.mockResolvedValue({
    subjects: { version: 1, lastUpdated: 'now', data: {} },
    attendance: {},
    availablePeriods: [],
  });
  api.exams.mockResolvedValue([{ code: 'MT101', sections: [] }]);
  api.schedule.mockResolvedValue(LESSONS);
  api.studyPlan.mockResolvedValue({ cz: { groups: [] }, en: { groups: [] } });
  api.pastSubjects.mockResolvedValue({ cz: {}, en: {} });
  api.studyStats.mockResolvedValue({ credits: 30 });
  api.studyComparison.mockResolvedValue({ rank: 1 });
  api.cvicneTests.mockResolvedValue({ tests: [] });
  api.odevzdavarny.mockResolvedValue({ assignments: [] });
  api.files.mockResolvedValue([]);
  api.syllabus.mockResolvedValue({ requirements: [] });
  api.zaznamnik.mockResolvedValue({});
  api.groupIds.mockResolvedValue({});
  api.classmates.mockResolvedValue({ students: [] });
  api.unfinished.mockResolvedValue([]);
}

/** Fresh module registry per test — cachedData and the TTL stamps are module state. */
async function loadSync() {
  vi.resetModules();
  return import('../syncService');
}

type SyncUpdate = { type: string; data: Record<string, unknown> };

async function updates(): Promise<SyncUpdate[]> {
  const { sendToIframe } = await import('../iframeManager');
  return vi
    .mocked(sendToIframe)
    .mock.calls.map((c) => c[0] as unknown as SyncUpdate)
    .filter((m) => m.type === 'REIS_SYNC_UPDATE');
}

const AOS = {
  code: 'EBC-XYZ',
  name: 'Ukázkový předmět',
  faculty: 'PEF',
  period: 'LS 2025/2026',
  note: 'Předmět může být zapsán do období LS 2026/2027.',
};

const lastUnfinished = (posted: SyncUpdate[]) =>
  posted
    .map((m) => m.data.unfinishedSubjects)
    .filter((s) => s !== undefined)
    .at(-1);

describe("the extension hands IS's unfinished subjects to the iframe", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    primeResponses();
  });

  it('reads them for the study and posts them', async () => {
    const { syncAllData } = await loadSync();
    api.unfinished.mockResolvedValue([AOS]);
    await syncAllData();
    expect(api.unfinished).toHaveBeenCalledWith('st1');
    expect(lastUnfinished(await updates())).toEqual([AOS]);
  });

  it('keeps the last list when a read fails', async () => {
    const { syncAllData } = await loadSync();
    api.unfinished.mockResolvedValue([AOS]);
    await syncAllData();
    // A full crawl again, past the daily TTL.
    const { resetSyncTtl } = await import('../syncTtl');
    resetSyncTtl();
    api.unfinished.mockRejectedValue(new Error('IS down'));
    await syncAllData();
    expect(lastUnfinished(await updates())).toEqual([AOS]);
  });
});
