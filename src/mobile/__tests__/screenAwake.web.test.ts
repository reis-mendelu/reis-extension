import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fakeSentinel, setWakeLock, setVisibility, settle } from './screenAwakeFakes';

let native = true;
const plugin = {
  keepAwake: vi.fn(async () => {}),
  allowSleep: vi.fn(async () => {}),
};
const registerPlugin = vi.fn((_name: string) => plugin);

vi.mock('@capacitor/core', () => ({
  registerPlugin: (name: string) => registerPlugin(name),
  Capacitor: { isNativePlatform: () => native },
}));

const { holdScreenAwake, isScreenKeptOn, onScreenKeptChange, __resetScreenAwakeForTests } =
  await import('../screenAwake');

beforeEach(() => {
  __resetScreenAwakeForTests();
  native = true;
  plugin.keepAwake.mockReset().mockResolvedValue(undefined);
  plugin.allowSleep.mockReset().mockResolvedValue(undefined);
  setVisibility('visible');
});

afterEach(() => {
  setWakeLock(undefined);
});

describe('holdScreenAwake on web and in the extension', () => {
  beforeEach(() => {
    native = false;
  });

  it('asks the browser for a screen wake lock and releases it', async () => {
    const sentinel = fakeSentinel();
    const request = vi.fn(async () => sentinel);
    setWakeLock({ request });
    const release = await holdScreenAwake();
    expect(request).toHaveBeenCalledWith('screen');
    await release();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(plugin.keepAwake).not.toHaveBeenCalled();
  });

  it('says the screen is kept on only once the browser granted the lock', async () => {
    setWakeLock({ request: vi.fn(async () => Promise.reject(new Error('NotAllowedError'))) });
    const refused = await holdScreenAwake();
    expect(isScreenKeptOn()).toBe(false);
    await refused();
    setWakeLock({ request: vi.fn(async () => fakeSentinel()) });
    const granted = await holdScreenAwake();
    expect(isScreenKeptOn()).toBe(true);
    await granted();
    expect(isScreenKeptOn()).toBe(false);
  });

  it('tells listeners when the browser takes the lock back and when it is granted again', async () => {
    const first = fakeSentinel();
    const request = vi.fn(async () => first);
    setWakeLock({ request });
    const seen: boolean[] = [];
    const stop = onScreenKeptChange(() => seen.push(isScreenKeptOn()));
    const release = await holdScreenAwake();
    expect(seen).toEqual([true]);
    setVisibility('hidden');
    await settle();
    expect(seen).toEqual([true, false]);
    request.mockRejectedValueOnce(new Error('NotAllowedError'));
    setVisibility('visible');
    await settle();
    expect(seen).toEqual([true, false]);
    request.mockResolvedValueOnce(fakeSentinel());
    setVisibility('hidden');
    setVisibility('visible');
    await settle();
    expect(seen).toEqual([true, false, true]);
    stop();
    await release();
    expect(seen).toEqual([true, false, true]);
  });

  it('counts holds on web too', async () => {
    const sentinel = fakeSentinel();
    const request = vi.fn(async () => sentinel);
    setWakeLock({ request });
    const a = await holdScreenAwake();
    const b = await holdScreenAwake();
    expect(request).toHaveBeenCalledTimes(1);
    await a();
    expect(sentinel.release).not.toHaveBeenCalled();
    await b();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
  });

  it('releases a lock that arrives after its holder already let go', async () => {
    const first = fakeSentinel();
    const late = fakeSentinel();
    let grant: (s: unknown) => void = () => {};
    const request = vi
      .fn()
      .mockResolvedValueOnce(first)
      .mockImplementationOnce(() => new Promise((r) => (grant = r)));
    setWakeLock({ request });
    const release = await holdScreenAwake();
    // Back from the background: the lock is asked for again, and the holder
    // lets go before the browser answers.
    setVisibility('hidden');
    await settle();
    setVisibility('visible');
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    const releasing = release();
    grant(late);
    await releasing;
    expect(late.release).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the browser refuses the lock', async () => {
    setWakeLock({
      request: vi.fn(async () => Promise.reject(new DOMException('no', 'NotAllowedError'))),
    });
    const release = await holdScreenAwake();
    await expect(release()).resolves.toBeUndefined();
  });

  it('does nothing without the Wake Lock API, and still returns a release', async () => {
    setWakeLock(undefined);
    const release = await holdScreenAwake();
    await expect(release()).resolves.toBeUndefined();
    expect(plugin.keepAwake).not.toHaveBeenCalled();
  });

  /** Leaving the app lets the screen sleep; coming back while still held keeps it on again. */
  it('lets go when the page is hidden and asks again when it is shown', async () => {
    const first = fakeSentinel();
    const second = fakeSentinel();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    setWakeLock({ request });
    const release = await holdScreenAwake();
    setVisibility('hidden');
    await settle();
    expect(first.release).toHaveBeenCalled();
    setVisibility('visible');
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    await release();
    expect(second.release).toHaveBeenCalledTimes(1);
  });

  it('does not ask again on return once every hold is released', async () => {
    const request = vi.fn(async () => fakeSentinel());
    setWakeLock({ request });
    await (
      await holdScreenAwake()
    )();
    setVisibility('hidden');
    setVisibility('visible');
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
