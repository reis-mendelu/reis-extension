import { describe, it, expect, vi, beforeEach } from 'vitest';
const rpc = vi.fn();
vi.mock('@/services/admin/authClient', () => ({
  adminAuthClient: { rpc: (...a: unknown[]) => rpc(...a) },
}));
vi.mock('@/utils/mock/devSociety', () => ({ DEV_SOCIETY: false }));
import { fetchSchoolInstalls } from '../schoolInstalls';

// The shape school_installs_unchecked() returns (supabase/tests/school_installs.test.sql).
const RAW = {
  schools: [
    { school: 'mendelu', today: 812, d7: 1650, d30: 2104 },
    { school: 'vse', today: -1, d7: 6, d30: 11 },
  ],
};

describe('fetchSchoolInstalls', () => {
  beforeEach(() => rpc.mockReset());

  it('keeps the rows as they come', async () => {
    rpc.mockResolvedValue({ data: RAW, error: null });

    expect(await fetchSchoolInstalls()).toEqual(RAW);
    expect(rpc).toHaveBeenLastCalledWith('school_installs');
  });

  it('answers null on an error or a malformed payload', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'forbidden' } });
    expect(await fetchSchoolInstalls()).toBeNull();

    rpc.mockResolvedValueOnce({ data: { schools: [{ school: 'vse' }] }, error: null });
    expect(await fetchSchoolInstalls()).toBeNull();
  });
});
