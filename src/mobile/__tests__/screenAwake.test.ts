import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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

const { holdScreenAwake, __resetScreenAwakeForTests } = await import('../screenAwake');
// Read now: the suite's config clears mock calls between tests.
const registeredAs = registerPlugin.mock.calls.map((c) => c[0]);

/** A WakeLockSentinel the browser could hand back, with its `release` event. */
function fakeSentinel() {
  const listeners: (() => void)[] = [];
  const s = {
    released: false,
    release: vi.fn(async () => {
      if (s.released) return;
      s.released = true;
      listeners.forEach((l) => l());
    }),
    addEventListener: (_type: string, l: () => void) => listeners.push(l),
  };
  return s;
}

function setWakeLock(value: unknown) {
  Object.defineProperty(navigator, 'wakeLock', { value, configurable: true });
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

const settle = () => new Promise((r) => setTimeout(r, 0));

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

describe('holdScreenAwake on the native app', () => {
  it('registers the plugin under its native jsName', () => {
    expect(registeredAs).toEqual(['ScreenAwake']);
  });

  it('turns the screen-on flag on for the first hold and off when it is released', async () => {
    const release = await holdScreenAwake();
    expect(plugin.keepAwake).toHaveBeenCalledTimes(1);
    expect(plugin.allowSleep).not.toHaveBeenCalled();
    await release();
    expect(plugin.allowSleep).toHaveBeenCalledTimes(1);
  });

  it('counts holds, so one holder letting go does not cancel the other', async () => {
    const a = await holdScreenAwake();
    const b = await holdScreenAwake();
    expect(plugin.keepAwake).toHaveBeenCalledTimes(1);
    await a();
    expect(plugin.allowSleep).not.toHaveBeenCalled();
    await b();
    expect(plugin.allowSleep).toHaveBeenCalledTimes(1);
  });

  it('ignores a second call of the same release function', async () => {
    const a = await holdScreenAwake();
    const b = await holdScreenAwake();
    await a();
    await a();
    expect(plugin.allowSleep).not.toHaveBeenCalled();
    await b();
    expect(plugin.allowSleep).toHaveBeenCalledTimes(1);
  });

  it('turns the flag on again for a hold taken after everything was released', async () => {
    await (
      await holdScreenAwake()
    )();
    await holdScreenAwake();
    expect(plugin.keepAwake).toHaveBeenCalledTimes(2);
  });

  /** An older native build without the plugin must not break the screen that asked. */
  it('swallows a native call that rejects and still hands back a release', async () => {
    plugin.keepAwake.mockRejectedValue(new Error('"ScreenAwake" plugin is not implemented'));
    const release = await holdScreenAwake();
    await expect(release()).resolves.toBeUndefined();
  });

  it('leaves the web wake lock alone on the native app', async () => {
    const request = vi.fn(async () => fakeSentinel());
    setWakeLock({ request });
    await holdScreenAwake();
    expect(request).not.toHaveBeenCalled();
  });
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
