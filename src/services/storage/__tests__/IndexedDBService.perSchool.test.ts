/**
 * Two schools in one browser never share a database. The iframe's IndexedDB
 * is one origin (the extension's) for every school, and `utils/userParams.ts`
 * wipes it when the student id changes, so a shared `reis_db` would let a
 * ČZU tab wipe the MENDELU student's data and the other way round.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { databaseName } from '../databaseName';

async function serviceFor(id: 'mendelu' | 'czu') {
  vi.resetModules();
  const school = await import('../../../utils/school');
  school.installSchool(id);
  return (await import('../IndexedDBService')).IndexedDBService;
}

async function readRaw(name: string, key: string): Promise<unknown> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    if (!db.objectStoreNames.contains('meta')) return undefined;
    return await new Promise((resolve, reject) => {
      const req = db.transaction('meta').objectStore('meta').get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

describe('the database name', () => {
  it('is reis_db for MENDELU, unchanged, and reis_db@<id> for any other school', () => {
    expect(databaseName('mendelu', false)).toBe('reis_db');
    expect(databaseName('czu', false)).toBe('reis_db@czu');
    expect(databaseName('vssvalzbety', false)).toBe('reis_db@vssvalzbety');
  });

  it('keeps demo data apart from real data at every school', () => {
    expect(databaseName('mendelu', true)).toBe('reis_db_mock');
    expect(databaseName('czu', true)).toBe('reis_db_mock@czu');
  });
});

describe('IndexedDBService at two schools in one browser', () => {
  afterEach(() => {
    vi.resetModules();
  });

  it("writes each school's data to its own database", async () => {
    const czu = await serviceFor('czu');
    await czu.set('meta', 'per_school_probe', 'czu');
    const mendelu = await serviceFor('mendelu');
    await mendelu.set('meta', 'per_school_probe', 'mendelu');

    expect(await readRaw('reis_db@czu', 'per_school_probe')).toBe('czu');
    expect(await readRaw('reis_db', 'per_school_probe')).toBe('mendelu');
  });

  it("a wipe at one school leaves the other school's data", async () => {
    const mendelu = await serviceFor('mendelu');
    await mendelu.set('meta', 'per_school_kept', 'kept');
    const czu = await serviceFor('czu');
    await czu.set('meta', 'per_school_kept', 'czu');
    await czu.clearAll();

    expect(await readRaw('reis_db', 'per_school_kept')).toBe('kept');
    expect(await readRaw('reis_db@czu', 'per_school_kept')).toBeUndefined();
  });
});

describe('a per-school build (REIS_SCHOOL=vse)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps the reis_db it always had: its notes cannot be re-synced from IS', async () => {
    vi.stubEnv('VITE_REIS_SCHOOL', 'vse');
    vi.resetModules();
    const { IndexedDBService } = await import('../IndexedDBService');
    await IndexedDBService.set('meta', 'pinned_probe', 'vse');
    expect(await readRaw('reis_db', 'pinned_probe')).toBe('vse');
    expect(await readRaw('reis_db@vse', 'pinned_probe')).toBeUndefined();
  });
});
