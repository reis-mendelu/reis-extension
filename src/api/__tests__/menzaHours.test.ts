import { describe, it, expect, vi, beforeEach } from 'vitest';

const { select, upsert, del } = vi.hoisted(() => ({
  select: vi.fn<(...a: unknown[]) => Promise<{ data: unknown; error: unknown }>>(),
  upsert: vi.fn<(...a: unknown[]) => Promise<{ error: unknown }>>(),
  del: vi.fn<(...a: unknown[]) => Promise<{ data: unknown; error: unknown }>>(),
}));
vi.mock('../../services/spolky/supabaseClient', () => ({
  supabase: { from: () => ({ select: (...a: unknown[]) => select(...a) }) },
}));
vi.mock('../../services/admin/authClient', () => ({
  adminAuthClient: {
    from: () => ({
      upsert: (...a: unknown[]) => upsert(...a),
      delete: () => ({
        eq: (...a: unknown[]) => ({ select: () => del(...a) }),
      }),
    }),
  },
}));
vi.mock('../../utils/mock/devSociety', () => ({ DEV_SOCIETY: false }));
vi.mock('../../utils/reportError', () => ({ logError: vi.fn() }));

import { fetchMenzaHoursOverrides } from '../menzaHours';
import { clearMenzaHours, saveMenzaHours } from '../menzaHoursAdmin';

describe('fetchMenzaHoursOverrides (what students read)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('maps the rows to outlet -> lines in both languages', async () => {
    select.mockResolvedValue({
      data: [{ outlet: 'Pizza', lines_cz: ['Po-Čt 8:00 - 15:00'], lines_en: [] }],
      error: null,
    });
    expect(await fetchMenzaHoursOverrides()).toEqual({
      Pizza: { cz: ['Po-Čt 8:00 - 15:00'], en: [] },
    });
    expect(select).toHaveBeenCalledWith('outlet, lines_cz, lines_en');
  });

  it('skips a malformed row without hiding the others', async () => {
    select.mockResolvedValue({
      data: [
        { outlet: 'X', lines_cz: [], lines_en: [] },
        { outlet: 'KA', lines_cz: ['Po-Čt 11:30-14:00'], lines_en: ['  '] },
        { outlet: 'JAK', lines_cz: ['Po-Čt 11:00-14:00'], lines_en: [] },
      ],
      error: null,
    });
    expect(Object.keys((await fetchMenzaHoursOverrides())!)).toEqual(['JAK']);
  });

  it('is unknown, not empty, when the request fails: the caller keeps what it had', async () => {
    select.mockResolvedValue({ data: null, error: { message: 'offline' } });
    expect(await fetchMenzaHoursOverrides()).toBeNull();
    select.mockRejectedValue(new Error('network'));
    expect(await fetchMenzaHoursOverrides()).toBeNull();
  });

  it('is an empty set, not unknown, when no hours were overridden', async () => {
    select.mockResolvedValue({ data: [], error: null });
    expect(await fetchMenzaHoursOverrides()).toEqual({});
  });
});

describe('menzaHoursAdmin (what the console writes)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('upserts on the outlet', async () => {
    upsert.mockResolvedValue({ error: null });
    expect(await saveMenzaHours('Pizza', { cz: ['Po-Čt 8:00 - 15:00'], en: [] })).toBe(true);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ outlet: 'Pizza', lines_cz: ['Po-Čt 8:00 - 15:00'], lines_en: [] }),
      { onConflict: 'outlet' }
    );
  });

  it('reports a failed save', async () => {
    upsert.mockResolvedValue({ error: { message: 'denied' } });
    expect(await saveMenzaHours('X', { cz: ['x'], en: [] })).toBe(false);
  });

  it('counts a clear only when a row came back: RLS answers a refused delete with zero rows', async () => {
    del.mockResolvedValue({ data: [{ outlet: 'X' }], error: null });
    expect(await clearMenzaHours('X')).toBe(true);
    del.mockResolvedValue({ data: [], error: null });
    expect(await clearMenzaHours('X')).toBe(false);
  });
});
