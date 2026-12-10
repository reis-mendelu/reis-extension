import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fakeSentinel, setWakeLock, setVisibility } from './screenAwakeFakes';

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

const { holdScreenAwake, isScreenKeptOn, __resetScreenAwakeForTests } =
  await import('../screenAwake');
// Read now: the suite's config clears mock calls between tests.
const registeredAs = registerPlugin.mock.calls.map((c) => c[0]);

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

  it('says the screen is kept on only when the native flag took', async () => {
    plugin.keepAwake.mockRejectedValueOnce(new Error('no window'));
    const failed = await holdScreenAwake();
    expect(isScreenKeptOn()).toBe(false);
    await failed();
    const ok = await holdScreenAwake();
    expect(isScreenKeptOn()).toBe(true);
    await ok();
    expect(isScreenKeptOn()).toBe(false);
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

/**
 * A page reload starts this module over at zero holds while the native plugin
 * instance survives, so each native half must drop its own flag on a page
 * load, or nobody is left to release it and the phone never auto-locks.
 */
describe('the native halves forget a hold when the page reloads', () => {
  const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
  /**
   * The body of the reload handler, up to the next method. Native code has no
   * test runner in CI (no Gradle or Xcode step), so this pins what the handler
   * does, not only that it exists: both the saved hold and the flag must go.
   */
  const handler = (src: string, start: string) => {
    const at = src.indexOf(start);
    expect(at, `${start} not found`).toBeGreaterThan(-1);
    return src.slice(at, src.indexOf('\n    }\n', at));
  };

  it('iOS clears the saved hold and the idle-timer flag when the web view starts loading', () => {
    const body = handler(
      read('native/capacitor-screen-awake/ios/Sources/ScreenAwakePlugin/ScreenAwakePlugin.swift'),
      'observe(\\.isLoading'
    );
    expect(body).toMatch(/self\?\.held = false/);
    expect(body).toContain('isIdleTimerDisabled = false');
  });

  it('Android clears the saved hold and the window flag when a page starts', () => {
    const body = handler(
      read('android/app/src/main/java/cz/reis/app/ScreenAwakePlugin.java'),
      'public void onPageStarted('
    );
    expect(body).toContain('held = false;');
    expect(body).toContain('apply(false);');
  });
});
