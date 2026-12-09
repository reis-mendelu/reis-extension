import { describe, it, expect, beforeEach, vi } from 'vitest';
import { create } from 'zustand';
import { IndexedDBService } from '../../../services/storage';
import { createEventTapHintSlice, type EventTapHintSlice } from '../createEventTapHintSlice';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(), set: vi.fn() },
}));

/** RE-009's one-time bubble: a flag kept on the device and nowhere else. */
const make = () =>
  create<EventTapHintSlice>()((...a) =>
    (createEventTapHintSlice as never as (...x: unknown[]) => EventTapHintSlice)(...a)
  );

describe('createEventTapHintSlice', () => {
  beforeEach(() => {
    vi.mocked(IndexedDBService.get).mockReset();
    vi.mocked(IndexedDBService.set)
      .mockReset()
      .mockResolvedValue(undefined as never);
  });

  it('is unknown until read, which never shows the bubble', () => {
    expect(make().getState().eventTapHintSeen).toBeNull();
  });

  it('reads the flag once, however often it is asked', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValue(true as never);
    const store = make();
    await Promise.all([
      store.getState().hydrateEventTapHint(),
      store.getState().hydrateEventTapHint(),
    ]);
    expect(IndexedDBService.get).toHaveBeenCalledTimes(1);
    expect(IndexedDBService.get).toHaveBeenCalledWith('meta', 'event_tap_hint_seen');
    expect(store.getState().eventTapHintSeen).toBe(true);
  });

  it('a missing flag is unseen', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValue(undefined as never);
    const store = make();
    await store.getState().hydrateEventTapHint();
    expect(store.getState().eventTapHintSeen).toBe(false);
  });

  it('marking writes once, state first', () => {
    const store = make();
    store.getState().markEventTapHintSeen();
    store.getState().markEventTapHintSeen();
    expect(store.getState().eventTapHintSeen).toBe(true);
    expect(IndexedDBService.set).toHaveBeenCalledTimes(1);
    expect(IndexedDBService.set).toHaveBeenCalledWith('meta', 'event_tap_hint_seen', true);
  });

  it('a mark before a slow read is not undone by it', async () => {
    let resolve: (v: unknown) => void = () => {};
    vi.mocked(IndexedDBService.get).mockReturnValue(new Promise((r) => (resolve = r)) as never);
    const store = make();
    const read = store.getState().hydrateEventTapHint();
    store.getState().markEventTapHintSeen();
    resolve(undefined);
    await read;
    expect(store.getState().eventTapHintSeen).toBe(true);
  });
});
