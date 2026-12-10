import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';

/**
 * The extension's half of IS's Neukončené předměty: the content script reads
 * registrace.pl and pushes the list; the iframe puts it in the store, where
 * Předměty's card reads it. An empty list is IS's answer too (the subject was
 * enrolled again). A push without the key changes nothing.
 */

const store = {
  loadGradeHistory: vi.fn(),
  setNavPages: vi.fn(),
  markSyncLoaded: vi.fn(),
  setSchedule: vi.fn(),
  setStudyStats: vi.fn(),
  setStudyComparison: vi.fn(),
  setCvicneTests: vi.fn(),
  setOdevzdavarny: vi.fn(),
  setUnfinishedSubjects: vi.fn(),
  setExams: vi.fn(),
  setAttendance: vi.fn(),
  setZaznamnikBatch: vi.fn(),
  setSyncStatus: vi.fn(),
  fetchAllFiles: vi.fn(),
  fetchAllClassmates: vi.fn(),
  fetchAllExamClassmates: vi.fn(),
};

vi.mock('../../store/useAppStore', () => ({
  useAppStore: { getState: () => store, subscribe: vi.fn(() => vi.fn()) },
  initializeStore: vi.fn(async () => vi.fn()),
}));

const { idbSet } = vi.hoisted(() => ({ idbSet: vi.fn(async () => undefined) }));
vi.mock('../../services/storage', () => ({
  IndexedDBService: {
    get: vi.fn(async (store: string, key: string) =>
      store === 'meta' && key === 'reis_user_params' ? { studium: 'st', obdobi: 'ob' } : undefined
    ),
    set: idbSet,
  },
}));

vi.mock('../../services/sync', () => ({
  syncService: { triggerRefresh: vi.fn() },
  syncGradeHistory: vi.fn(async () => undefined),
}));
vi.mock('../../services/loadRealDataSnapshot', () => ({
  loadRealDataSnapshot: vi.fn(async () => false),
}));
vi.mock('../../api/proxyClient', () => ({
  isInIframe: vi.fn(() => false),
  signalReady: vi.fn(),
  requestData: vi.fn(),
}));
vi.mock('../../platform', () => ({ getPlatform: vi.fn(() => ({ kind: 'web' })) }));
vi.mock('../../utils/reportError', () => ({ logError: vi.fn() }));

import { useAppLogic } from '../useAppLogic';

async function push(data: Record<string, unknown>): Promise<void> {
  window.dispatchEvent(
    new MessageEvent('message', {
      data: { type: 'REIS_SYNC_UPDATE', data },
      origin: window.location.origin,
      source: window,
    })
  );
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
}

const ONE = {
  code: 'EBC-XYZ',
  name: 'Ukázkový předmět',
  faculty: 'PEF',
  period: 'LS 2025/2026',
  note: 'Předmět může být zapsán do období LS 2026/2027.',
};

describe('a sync push carrying the unfinished subjects', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_USE_MOCK_DATA', '');
    renderHook(() => useAppLogic());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it('puts the list in the store', async () => {
    await push({ unfinishedSubjects: [ONE] });
    expect(store.setUnfinishedSubjects).toHaveBeenCalledWith([ONE]);
  });

  it('clears it when IS lists none', async () => {
    await push({ unfinishedSubjects: [] });
    expect(store.setUnfinishedSubjects).toHaveBeenCalledWith([]);
  });

  it('leaves it alone when the push does not carry it', async () => {
    await push({ exams: [] });
    expect(store.setUnfinishedSubjects).not.toHaveBeenCalled();
  });
});
