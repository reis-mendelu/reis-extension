import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IndexedDBService } from '../../storage';
import { retireBulletin, RETIRED_BULLETIN_KEYS } from '../retireBulletin';

describe('retireBulletin', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('deletes every key the removed Vývěska kept', async () => {
    const del = vi.spyOn(IndexedDBService, 'delete').mockResolvedValue(undefined as never);
    await retireBulletin();
    expect(del.mock.calls.map((c) => c[1]).sort()).toEqual([...RETIRED_BULLETIN_KEYS].sort());
    expect(del.mock.calls.every((c) => c[0] === 'meta')).toBe(true);
  });

  it('never rejects', async () => {
    vi.spyOn(IndexedDBService, 'delete').mockRejectedValue(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(retireBulletin()).resolves.toBeUndefined();
  });
});
