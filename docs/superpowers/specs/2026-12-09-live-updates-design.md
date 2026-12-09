# Live updates for the phone and iPad apps (design record)

Status: **proposal, 2026-12-09. Nothing is built.** Asked for by Dominik ("install the update via
the internet when the person opens the app"). Every decision marked **D** below is his to make
before step 1.

## Why

A fix reaches a phone in three slow hops: App Store review (a day or two), the store's own
auto-update (days), and the phones that never auto-update at all. On 15 Nov 2026 IS changed its
markup; 5.7.0 already read it, but about 230 phones stayed on 5.6.0 and lost Předměty
(suggestions 46, 47). The answer so far has been to ask: "Nová verze reISu" in Novinky
(`src/mobile/appUpdate.ts`) and, after that incident, the critical-version pop-up
(`src/mobile/criticalUpdate.ts`, `critical_app_version`). Both still wait for the student and the
store.

On the phone and iPad, everything reIS does in IS (the API layer, the parsers, every screen) is
the web bundle inside the Capacitor shell (`webDir: 'dist-capacitor'`). The native shell is
small and changes rarely: plugins in `native/`, the `@capacitor/*` and `@capgo/*` packages,
`ios/` and `android/`. A parser fix is a web-bundle change. If the shell can swap its web bundle
for a newer one it downloads itself, a fix reaches every phone the next time the app opens,
whatever the store is doing.

## What the stores allow

- **Google Play** forbids downloading executable code from outside Play and explicitly exempts
  code that runs in a virtual machine or an interpreter, "such as JavaScript in a webview or
  browser". A Capacitor web bundle is exactly that.
- **Apple**: Guideline 2.5.2 forbids downloading code that "introduces or changes features or
  functionality", while the Developer Program License Agreement allows interpreted code run by
  WebKit that does not change the app's primary purpose. Apps that use live updates to ship whole
  new features around review are the ones that get rejected. See **D1**. (The research fetch of
  Apple's page failed: quote both texts from Apple before D1 is decided.)
- **Chrome Web Store and Firefox Add-ons forbid it outright** (Manifest V3 "remotely hosted
  code": every line of logic must be in the reviewed package). Breaking this gets the extension
  taken down. JSON and CSS are not "code" under that policy, which is what step 6 and the
  idea at the end rely on. **The extension gets no live updates.** It needs them least: the browser updates
  it on its own within hours of approval. Its part of this design is the small step 6.

## Goals

- A web-only fix reaches every phone and iPad whose shell can run it, at the next app start
  after it is published, with no store involvement.
- Phones that never take store updates still get web fixes.
- A bad bundle cannot brick the app: the phone goes back to the last bundle that started, by
  itself.
- Only reIS's release pipeline can produce a bundle a phone will accept.

## Non-goals and anti-goals

- No live updates in the extension (store policy, above). Pinned by a guard.
- No native changes over the air. A new plugin, permission or native fix still ships through
  the stores, as now.
- No third-party update service that learns about devices: no Capgo cloud, no device id, no
  per-device statistics.
- The update check never carries anything about the student, not even the app's version: the
  device compares, as `critical_app_version` does.
- Anti-goal: a mechanism that lets anyone but the release pipeline put code on a student's phone.

## How it works

### The pieces

1. **The plugin: `@capgo/capacitor-updater@^8` in manual mode.** Open source (MPL-2.0; its
   major version follows Capacitor's, and reIS is on Capacitor 8), and maintained by
   the same people as the `@capgo/capacitor-inappbrowser` and `@capgo/native-purchases`
   plugins reIS already ships. Manual mode means the app decides when to download and when to
   switch; the plugin downloads a zip, unpacks it, keeps the previous bundle, and serves the new
   one from the same origin, which should keep IndexedDB and stored settings (the spike
   confirms it). Every Capgo cloud
   endpoint (updates, statistics, channels) is switched off in `capacitor.config.ts`, and a
   guard test pins that. Plugin specifics are in "Plugin facts" below.
2. **The pointer: one Supabase row, `live_bundle`.** It holds the newest bundle's version, the
   native compatibility number it needs (below), its download URL, its signed SHA-256 checksum
   and its session key. Public anonymous read, written only by the release pipeline. Same
   pattern as `critical_app_version`: a row, not a file on a CDN, so publishing and pulling a bundle take
   effect at once. A jsDelivr file can stay cached for hours, which would defeat the point.
3. **The bundle: a zip in a public Supabase Storage bucket, `live-bundles`**, one immutable file
   per version and hash (`5.8.2-<sha>.zip`).
4. **The signature: the plugin's own Encryption V2.** The public key goes in the plugin's
   `publicKey` setting in `capacitor.config.ts`, compiled into the shell. The release job
   encrypts each bundle and signs its SHA-256 with the private key, which exists only as a
   GitHub secret in a protected environment. The plugin installs a bundle "only when its
   checksum and session key were produced with the matching private key". On a mismatch it
   deletes the download and stays on the bundle it has. Whoever controls the Supabase row or the
   bucket still cannot run code on a phone without that key. (The encryption itself hides
   nothing: the key that decrypts is in the app. Signing is what matters.)

### The native compatibility number

A bundle may only go to a shell that has every native piece it calls. A constant
`NATIVE_API = <n>` is compiled into both the shell and the bundle. A guard test hashes the
native surface (the native package versions in `package.json`, `native/`, `ios/App/App`,
`android/app/src/main`, `capacitor.config.ts`) and fails when the hash changes without the
constant being bumped. A phone accepts a bundle only when the bundle's `NATIVE_API` equals its
shell's. When a release changes the native surface, its bundle simply does not go to older
shells, and those students get the fix through the store as today, with "Nová verze reISu" and
the critical pop-up still working for them.

### On the phone (`src/mobile/liveUpdate.ts`, phone tree only)

At start and on return to the app, next to `checkAppUpdate()` in `capacitor/startApp.ts`:

1. Read `live_bundle` anonymously. A failed read means "no update", never an error shown.
2. If its version is newer than the running bundle, its `NATIVE_API` matches, and it is not the
   bundle already downloaded: `download({ url, version, checksum, sessionKey })` (the plugin
   checks the signature), then `next()`. The plugin makes it active when the app goes to the
   background or is started again (**D2**). Never in the middle of a screen. Failed downloads
   and bad checksums share a budget of three tries per version.
3. On every start, the app calls `notifyAppReady()` as soon as the React root has rendered,
   before the IS login and before any network call. If it does not within `appReadyTimeout`
   (10 s by default), the plugin rolls back to the last bundle that started. **What this does
   not catch:** a bundle that boots fine but reads IS wrong. That is what pulling the bundle
   (below) is for.
4. When the store installs a newer shell, `resetWhenUpdate` (on by default) deletes the
   downloaded bundles, so a store update never runs an older downloaded bundle. That it then
   falls back to the built-in bundle is implied by the docs but not stated: the spike confirms it.

**Pulling a bad bundle:** point `live_bundle` back to the previous version, or to a "built-in"
marker that tells phones to reset to the bundle that shipped in their shell. Both are a single
SQL update, like the critical version.

### In the release run (`ship.yml`)

A new job, **Live bundle**, after **Database** and in parallel with the stores: build
`dist-capacitor` with the same command as the store builds, zip it, sign it, upload it, then
update `live_bundle`. It runs on every release (**D1**). Because it does not wait for App Review,
a native-compatible phone has the release within minutes of the merge. Like the other jobs it
is idempotent: a bundle already uploaded with the same hash is not uploaded again, and the
summary table gets one more row.

Hotfixes take the same path: a fix merged to `test` and released. There is no second, faster
path that skips the release PR. The release PR stays the last gate, as `CLAUDE.md` requires.

### Versions after a live update

`getAppVersion()` on the phone is the bundle's version (`__REIS_APP_VERSION__`), so after a live
update it reports the running code, which is what matters:

- **Critical pop-up:** a phone that got 5.8.2 live is at or above a critical 5.8.2 and is never
  asked to update. Correct: it has the fix.
- **"Nová verze reISu":** the store check compares the store's version with the native shell's,
  so a phone on shell 5.8.1 running bundle 5.8.2 may still be offered the 5.8.2 store build.
  Harmless, but the row should compare against the bundle version. Small change in
  `appUpdateOffer`.
- **Daily count:** `app_version` becomes the bundle version, so the admin console shows how many
  installs run each version: the reach of a live fix, with no new counter (**Count what you
  ship**: no counter needed).
- **Reports:** a report should carry both ("5.8.2 on shell 5.8.1"), since a bug can be in
  either. That adds a field to an existing flow: a disclosure change (below).

## Privacy and security

- **New flow: `live_update_check`** in `privacy/disclosures.ts`. Two anonymous reads (the
  `live_bundle` row and, when there is one, the zip from Storage), with no identifier and no
  version, the same shape as the `critical_app_version` exemption. Policy row: "Checking for a
  fix to reIS (mobile app only) — the app starts or you return to it — nothing about you".
  Apple/Play labels: no new data types.
- **Capgo's cloud off.** By default the plugin talks to `plugin.capgo.app` for updates, channels
  and statistics. The statistics include a device id and health signals (crashes, ANRs, memory
  warnings), and Capgo's `/updates` keeps device data. Config: `autoUpdate: false`,
  `statsUrl: ""` (the documented way to turn statistics off), and `updateUrl` and `channelUrl`
  pointed away from Capgo. The docs do not say whether `autoUpdate: false` alone stops every
  request to `updateUrl`, so the spike checks it with a network capture. A guard pins the config,
  and `check:app` already fails a build that calls an unexpected host at boot. reIS never calls
  `getDeviceId()`.
- **Signing key.** A new secret `LIVE_BUNDLE_SIGNING_KEY` in a GitHub environment `live-bundle`
  that only `ship.yml` on `main` can use. Dominik makes the key pair once, offline, and keeps a
  copy of the private key off GitHub. Rotating it means a new shell release, since the public
  key is compiled in.
- **Who can write the row and the bucket:** only `service_role`. RLS gives `anon` select only. The
  release job uses a service-role key scoped to this job's environment.
- **What a stolen signing key would mean:** code on every compatible phone at its next start,
  with the student's IS session. That is the same as a stolen App Store or Play upload key today,
  except there is no review in between, which is why the key lives in a protected environment
  and nowhere else.

## Plugin facts (read 2026-12-09)

From the plugin's README, its settings page and its API page. The plugin's self-hosting page
returned 404.

- MPL-2.0. Major version follows Capacitor, so `^8` for reIS; v9 needs Capacitor 9 and iOS 16.
- Manual API: `download({ url, version, sessionKey?, checksum?, manifest? })` stores a bundle
  without activating it; `next({ id })` activates on background or relaunch; `set({ id })`
  activates at once and destroys the JS context (not used); `reset({ toLastSuccessful })`;
  `current()` gives `{ bundle, native }`; `list()`, `delete()`, `getBuiltinVersion()`.
- `notifyAppReady()` must be called on every launch; `appReadyTimeout` is 10 s by default; a
  failed update rolls back to the last successful bundle.
- SHA-256 is the only checksum. With `publicKey` set, a bundle installs only when checksum and
  session key were made with the matching private key. In v9 the checksum format changes (it
  also covers the encrypted bytes), so moving to Capacitor 9 later means changing the signing step
  as well.
- `resetWhenUpdate` is on by default. `httpsOnly` is on by default since 8.54.0.
- The bundle is a zip of the build output with `index.html` at its root.
- Events: v8 has one listener per event (`updateFailed`, `appReloaded`, ...); v9 replaces them with
  one `updaterEvent`. Write against v8, and expect to change this when moving to Capacitor 9.
- The README advises not to download or switch bundles while the app is in App Store or Play
  review. With D1 "every release", the bundle is published while that same version is in
  review, but the reviewer's build is the store build, which already contains the code.

## Decisions for Dominik

- **D1. Every release, or only fixes?** *Recommended: every release.* The same code is submitted
  to Apple in the same run, so nothing reaches students that Apple will not also review, and
  phones never run a mix of old and new web code. The risk: Apple may read "the release was on
  phones before we reviewed it" as bypassing review when the release carries a large new
  feature. The fallback is "fixes only": a release labelled as a fix publishes a bundle, and a
  feature release waits for the store.
- **D2. When the new bundle becomes active.** *Recommended: at the next cold start or return to
  the app, never immediately.* Switching while the app is open reloads the screen under the
  student. The cost: a fix lands one app-open later.
- **D3. Hosting.** *Recommended: Supabase row plus Storage* (above). The alternative, a GitHub
  release asset, needs no new key, but its "latest" link is cached and a rollback is slower.
  Egress: bundle size × installs per release; measured in step 1.
- **D4. Staging channel.** A second row, `live_bundle_test`, read only by builds made with
  `VITE_LIVE_CHANNEL=test` (Dominik's phone via `push-to-phone`), so a bundle can be tried on a
  real phone before every student gets it.

## Steps

1. **Spike** (no student impact): add the plugin with every Capgo endpoint off, build
   `dist-capacitor`, measure the zipped size, and on a real iPhone and Android phone confirm that
   a bundle served from Storage installs, keeps IndexedDB and the stored session, rolls back
   when `notifyAppReady()` is withheld, and resets after a store update. Record the results here.
2. **Native surface guard:** `NATIVE_API` plus the hash test, and
   `src/test/guards/extensionHasNoLiveUpdate.test.ts` (the extension never imports the plugin,
   with the reason above).
3. **Device side:** `src/mobile/liveUpdate.ts` with a pure decision function
   (`utils/liveUpdateDecision.ts`, test first), `notifyAppReady()` after boot, the
   `appUpdateOffer` version fix, the disclosure, and the migration (`live_bundle` with
   `live-bundles` and RLS, additive).
4. **Release job:** the **Live bundle** job in `ship.yml` and its dry run in `ship-dryrun.yml`,
   the signing secret and environment, a row in the summary, and a section in
   `docs/release-pipeline.md`.
5. **First live release:** a shell that carries the plugin must reach the stores first, so the
   first release with this feature only installs it. The first bundle delivered over the air
   is the release after it.
6. **Extension, separately:** at start, ask the browser for an update (`requestUpdateCheck`), and
   when one is ready, reload only if no IS tab is open, since reloading orphans the content script
   in open IS tabs. To be checked: Firefox's support for `requestUpdateCheck`.

## Tree parity

This is not a capability a student sees or uses on either tree, but it exists on one product
only. The extension half is a deliberate no (store policy), pinned by
`extensionHasNoLiveUpdate.test.ts` with that reason.

## A cheaper idea for the parsers, not part of this design

What breaks when IS changes is usually one fact in a parser: a column position, a header word.
If those facts were a JSON file downloaded at runtime (data, not code, so the extension stores
allow it too), some IS changes could be fixed on all three products without any release. It
means touching the parsers, which `CLAUDE.md` asks to touch least, so it is only noted here.
