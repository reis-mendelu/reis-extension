import { Capacitor, registerPlugin } from '@capacitor/core';
import { logError } from '../utils/reportError';

interface ScreenAwakePlugin {
  keepAwake(): Promise<void>;
  allowSleep(): Promise<void>;
}

/**
 * Keeps the screen on while something needs the app to stay in front: subject
 * registration sends the student's picks at the faculty's opening second, and
 * iOS suspends the WebView once the phone locks, so nothing would be sent.
 *
 * Native half: native/capacitor-screen-awake (iOS `isIdleTimerDisabled`) and
 * android/.../ScreenAwakePlugin.java (`FLAG_KEEP_SCREEN_ON`). Both drop the flag
 * themselves when the app goes to the background and put it back on return
 * while it is still held, so the screen never stays on after the student
 * leaves and is on again when they come back to the screen that holds it.
 *
 * Off the native app (the dev webapp, the extension's iframe app) it falls back
 * to the Screen Wake Lock API where the browser has one, and otherwise does
 * nothing. A browser drops that lock whenever the page is hidden; it is asked
 * for again when the page is shown while a hold is still live. One the browser
 * drops while the page stays visible (battery saver) is asked for again only
 * at the next visibility change: good enough for a fallback.
 *
 * Never imported by the content script:
 * src/test/guards/screenAwakeIsNotInContentScript.test.ts.
 */
const ScreenAwake = registerPlugin<ScreenAwakePlugin>('ScreenAwake');

/** Live holds. The screen is kept on while this is above zero. */
let holds = 0;
/** What the native flag was last set to. */
let nativeOn = false;
/** The browser's lock while one is held. */
let sentinel: WakeLockSentinel | null = null;
/** Every change runs after the previous one, so a slow answer cannot reorder them. */
let queue: Promise<void> = Promise.resolve();
let listening = false;
/** Who wants to know when the screen stops or starts being kept on. */
const keptListeners = new Set<() => void>();
let lastKept = false;

/** Tells the listeners, once per real change of isScreenKeptOn(). */
function publish(): void {
  const now = isScreenKeptOn();
  if (now === lastKept) return;
  lastKept = now;
  keptListeners.forEach((l) => l());
}

function wakeLockApi(): WakeLock | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.wakeLock;
}

async function applyNative(): Promise<void> {
  const want = holds > 0;
  if (want === nativeOn) return;
  try {
    await (want ? ScreenAwake.keepAwake() : ScreenAwake.allowSleep());
    nativeOn = want;
  } catch (e) {
    logError('screenAwake.applyNative', e);
  }
}

async function applyWeb(): Promise<void> {
  const api = wakeLockApi();
  if (!api) return;
  const want = holds > 0 && document.visibilityState === 'visible';
  if (!want) {
    const held = sentinel;
    sentinel = null;
    await held?.release().catch(() => {});
    return;
  }
  if (sentinel) return;
  try {
    const granted = await api.request('screen');
    granted.addEventListener('release', () => {
      if (sentinel === granted) sentinel = null;
      publish();
    });
    sentinel = granted;
  } catch {
    // Refused: a hidden page, a frame without `screen-wake-lock`, a browser
    // that says no. The screen then sleeps as it always did.
  }
}

function apply(): Promise<void> {
  // The catch keeps one unexpected throw from rejecting every later hold and
  // release: holdScreenAwake promises never to reject.
  queue = queue
    .then(() => (Capacitor.isNativePlatform() ? applyNative() : applyWeb()))
    .catch((e) => logError('screenAwake.apply', e))
    .then(publish);
  return queue;
}

function listenForVisibility(): void {
  if (listening || typeof document === 'undefined') return;
  listening = true;
  document.addEventListener('visibilitychange', () => {
    if (!Capacitor.isNativePlatform()) void apply();
  });
}

/**
 * Takes a hold on the screen and resolves once the platform has been asked to
 * keep it on. Holds are counted: the screen may sleep again only when every
 * holder has called its release. A release is idempotent. Never rejects; where
 * nothing can keep the screen on, it does nothing.
 */
export async function holdScreenAwake(): Promise<() => Promise<void>> {
  listenForVisibility();
  holds += 1;
  await apply();
  let released = false;
  return async () => {
    if (released) return;
    released = true;
    holds -= 1;
    await apply();
  };
}

/**
 * Whether the screen is really being kept on now: the native flag took, or the
 * browser granted its lock. False while a request is pending or was refused, so
 * the screen can tell the student to keep it on themselves.
 */
export function isScreenKeptOn(): boolean {
  return Capacitor.isNativePlatform() ? nativeOn : sentinel !== null;
}

/**
 * Calls `listener` whenever isScreenKeptOn() changes: the lock granted, taken
 * back by the browser (a hidden page), granted again or refused. Returns the
 * unsubscribe.
 */
export function onScreenKeptChange(listener: () => void): () => void {
  keptListeners.add(listener);
  return () => keptListeners.delete(listener);
}

/** Test-only. Never call from app code. */
export function __resetScreenAwakeForTests(): void {
  holds = 0;
  nativeOn = false;
  sentinel = null;
  queue = Promise.resolve();
  lastKept = false;
  keptListeners.clear();
}
