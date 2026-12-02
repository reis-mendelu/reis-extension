import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useAppStore } from '../../useAppStore';

const prepareSchoolPages = vi.fn();
vi.mock('../../../api/sendPage/prepareSchoolPages', () => ({
  prepareSchoolPages: (...a: unknown[]) => prepareSchoolPages(...a),
}));
vi.mock('../../../utils/reportError', () => ({ logError: vi.fn() }));

const ready = { ok: true, prepared: [{ page: 'exams' }] };

describe('createSchoolPagesSlice', () => {
  beforeEach(() => {
    prepareSchoolPages.mockReset();
    useAppStore.setState({ schoolPages: { status: 'closed' } });
  });

  it('opens on preparing and ends on the pages', async () => {
    prepareSchoolPages.mockResolvedValue(ready);
    const run = useAppStore.getState().openSchoolPages();
    expect(useAppStore.getState().schoolPages.status).toBe('preparing');
    await run;
    expect(useAppStore.getState().schoolPages).toEqual({
      status: 'ready',
      prepared: ready.prepared,
    });
  });

  it('hands the run a live() that goes false when the sheet closes, and drops its result', async () => {
    let live: () => boolean = () => true;
    let finish: (v: unknown) => void = () => {};
    prepareSchoolPages.mockImplementation((_f: unknown, _p: unknown, l: () => boolean) => {
      live = l;
      return new Promise((r) => (finish = r));
    });
    const run = useAppStore.getState().openSchoolPages();
    await vi.waitFor(() => expect(prepareSchoolPages).toHaveBeenCalled());
    expect(live()).toBe(true);
    useAppStore.getState().closeSchoolPages();
    expect(live()).toBe(false);
    finish(ready);
    await run;
    expect(useAppStore.getState().schoolPages.status).toBe('closed');
  });

  it('a failure underneath ends on the failed state, not a spinner', async () => {
    prepareSchoolPages.mockImplementation(() => {
      throw new Error('chunk failed');
    });
    await useAppStore.getState().openSchoolPages();
    expect(useAppStore.getState().schoolPages).toEqual({ status: 'failed', reason: 'failed' });
  });
});
