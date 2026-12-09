import { describe, it, expect, beforeEach, vi } from 'vitest';
import { create } from 'zustand';
import { IndexedDBService } from '../../../services/storage';
import { createHintsSlice, type HintsSlice } from '../createHintsSlice';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(), set: vi.fn() },
}));

/** RE-009's one-time bubbles: flags kept on the device and nowhere else. */
const make = () =>
  create<HintsSlice>()((...a) =>
    (createHintsSlice as never as (...x: unknown[]) => HintsSlice)(...a)
  );

describe('createHintsSlice', () => {
  beforeEach(() => {
    vi.mocked(IndexedDBService.get).mockReset();
    vi.mocked(IndexedDBService.set)
      .mockReset()
      .mockResolvedValue(undefined as never);
  });

  it('is unknown until read, which never shows a bubble', () => {
    expect(make().getState().hintSeen.event_tap).toBeUndefined();
  });

  it('reads a flag once, however often it is asked', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValue(true as never);
    const store = make();
    await Promise.all([
      store.getState().hydrateHint('event_tap'),
      store.getState().hydrateHint('event_tap'),
    ]);
    expect(IndexedDBService.get).toHaveBeenCalledTimes(1);
    expect(IndexedDBService.get).toHaveBeenCalledWith('meta', 'hint_seen_event_tap');
    expect(store.getState().hintSeen.event_tap).toBe(true);
  });

  it('keeps the key the old extension hotspot saved, so it is not asked again', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValue(true as never);
    const store = make();
    await store.getState().hydrateHint('calendar_event_click');
    expect(IndexedDBService.get).toHaveBeenCalledWith('meta', 'hint_seen_calendar_event_click');
    expect(store.getState().hintSeen.calendar_event_click).toBe(true);
  });

  it('a missing or unreadable flag is unseen', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValueOnce(undefined as never);
    vi.mocked(IndexedDBService.get).mockRejectedValueOnce(new Error('idb'));
    const store = make();
    await store.getState().hydrateHint('event_tap');
    await store.getState().hydrateHint('calendar_event_click');
    expect(store.getState().hintSeen).toEqual({ event_tap: false, calendar_event_click: false });
  });

  it('marking writes once, state first, and only that flag', () => {
    const store = make();
    store.getState().markHintSeen('event_tap');
    store.getState().markHintSeen('event_tap');
    expect(store.getState().hintSeen).toEqual({ event_tap: true });
    expect(IndexedDBService.set).toHaveBeenCalledTimes(1);
    expect(IndexedDBService.set).toHaveBeenCalledWith('meta', 'hint_seen_event_tap', true);
  });

  it('a mark before a slow read is not undone by it', async () => {
    let resolve: (v: unknown) => void = () => {};
    vi.mocked(IndexedDBService.get).mockReturnValue(new Promise((r) => (resolve = r)) as never);
    const store = make();
    const read = store.getState().hydrateHint('event_tap');
    store.getState().markHintSeen('event_tap');
    resolve(undefined);
    await read;
    expect(store.getState().hintSeen.event_tap).toBe(true);
  });
});
