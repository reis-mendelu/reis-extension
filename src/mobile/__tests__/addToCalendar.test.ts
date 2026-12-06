import { describe, it, expect, vi, beforeEach } from 'vitest';

const createEventInteractively = vi.fn();
vi.mock('@capacitor/calendar', () => ({ Calendar: { createEventInteractively } }));
vi.mock('../openExternal', () => ({ openExternal: vi.fn(async () => {}) }));
vi.mock('../../utils/reportError', () => ({ logError: vi.fn() }));

import { addToNativeCalendar } from '../addToCalendar';
import { openExternal } from '../openExternal';
import { logError } from '../../utils/reportError';

const ev = {
  title: 'Benefiční vánoční svařák',
  date: '2026-12-09',
  endDate: null,
  time: '17:00',
  location: 'před budovou FRRMS',
  notes: 'Pořádá AU FRRMS',
};

describe('addToNativeCalendar', () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens the system's own editor, prefilled, with a two-hour default", async () => {
    createEventInteractively.mockResolvedValue({});
    await addToNativeCalendar(ev);
    const opts = createEventInteractively.mock.calls[0]![0];
    expect(opts.title).toBe(ev.title);
    expect(opts.location).toBe(ev.location);
    expect(opts.notes).toBe(ev.notes);
    expect(opts.isAllDay).toBe(false);
    expect(opts.startDate).toBe(new Date(2026, 11, 9, 17, 0).getTime());
    expect(opts.endDate - opts.startDate).toBe(2 * 3600_000);
  });

  it('a cancel in the editor is not an error', async () => {
    createEventInteractively.mockRejectedValue({ code: 'OS-PLUG-CLDR-0006' });
    await addToNativeCalendar(ev);
    expect(logError).not.toHaveBeenCalled();
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('any other failure is logged and falls back to the Google link', async () => {
    createEventInteractively.mockRejectedValue({ code: 'OS-PLUG-CLDR-0020' });
    await addToNativeCalendar(ev);
    expect(logError).toHaveBeenCalledWith('addToCalendar.native', expect.anything());
    expect(vi.mocked(openExternal).mock.calls[0]![0]).toMatch(
      /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/
    );
  });
});
