# @reis/capacitor-screen-awake

Keeps the screen on while reIS needs to stay in front: subject registration sends the
student's picks at the faculty's opening second, and iOS suspends the WebView once the
phone locks. iOS half of the `ScreenAwake` plugin (`UIApplication.isIdleTimerDisabled`);
the Android half is `android/app/src/main/java/cz/reis/app/ScreenAwakePlugin.java`
(`FLAG_KEEP_SCREEN_ON`).

JS goes through `src/mobile/screenAwake.ts` only:

```ts
const release = await holdScreenAwake();
// …
await release();
```

Holds are counted there, so native sees `keepAwake` on the first hold and `allowSleep`
after the last. Both halves clear the flag themselves when the app goes to the background
and put it back on return while it is still held. Off the native app the wrapper uses the
browser's Screen Wake Lock API, or does nothing.

Packaged, not an app-target file, for the reason `native/capacitor-secure-store/README.md`
gives: `cap sync` registers an iOS plugin only from an installed package. Local package,
never published; the app depends on it as `file:native/capacitor-screen-awake`.
