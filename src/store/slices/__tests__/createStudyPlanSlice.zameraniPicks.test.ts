import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(), set: vi.fn(async () => {}) },
}));

import { IndexedDBService } from '../../../services/storage';
import { useAppStore } from '../../useAppStore';

const get = vi.mocked(IndexedDBService.get);
const put = vi.mocked(IndexedDBService.set);

describe('zaměření picks live in the store (one copy for every open screen)', () => {
  beforeEach(() => {
    useAppStore.setState({ zameraniPicks: null });
    vi.clearAllMocks();
  });

  it('reads the stored picks once', async () => {
    get.mockResolvedValueOnce(['vyvoj webovych aplikaci']);
    await useAppStore.getState().loadZameraniPicks();
    expect(useAppStore.getState().zameraniPicks).toEqual(['vyvoj webovych aplikaci']);
  });

  it('a toggle is stored and seen at once', () => {
    useAppStore.setState({ zameraniPicks: ['a'] });
    useAppStore.getState().toggleZameraniPick('b');
    expect(useAppStore.getState().zameraniPicks).toEqual(['a', 'b']);
    expect(put).toHaveBeenCalledWith('meta', 'subjects_zamerani_picks', ['a', 'b']);
    useAppStore.getState().toggleZameraniPick('a');
    expect(useAppStore.getState().zameraniPicks).toEqual(['b']);
  });

  it('a toggle made during the read is not overwritten by it', async () => {
    let resolve: (v: unknown) => void = () => {};
    get.mockReturnValueOnce(new Promise((r) => (resolve = r)) as never);
    const loading = useAppStore.getState().loadZameraniPicks();
    useAppStore.getState().toggleZameraniPick('x');
    resolve(['old']);
    await loading;
    expect(useAppStore.getState().zameraniPicks).toEqual(['x']);
  });
});
