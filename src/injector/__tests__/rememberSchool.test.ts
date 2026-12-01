import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, unknown>();
const set = vi.fn(async (items: Record<string, unknown>) => {
  for (const [k, v] of Object.entries(items)) store.set(k, v);
});
vi.stubGlobal('chrome', {
  storage: {
    local: {
      get: async (key: string) => (store.has(key) ? { [key]: store.get(key) } : {}),
      set,
    },
  },
});

import { rememberSchool } from '../rememberSchool';

describe('rememberSchool', () => {
  beforeEach(() => {
    store.clear();
    set.mockClear();
  });

  it("records the page's school for the popup", async () => {
    await rememberSchool();
    expect(store.get('reis_school_seen')).toBe('mendelu');
  });

  it('replaces a school recorded earlier', async () => {
    store.set('reis_school_seen', 'vse');
    await rememberSchool();
    expect(store.get('reis_school_seen')).toBe('mendelu');
  });

  it('writes nothing when the record is already right', async () => {
    store.set('reis_school_seen', 'mendelu');
    await rememberSchool();
    expect(set).not.toHaveBeenCalled();
  });
});
