# Live updates for the phone and iPad apps (design record)

Status: **decisions agreed 2026-12-09; spike in progress (results below).** Asked for by Dominik
("install the update via the internet when the person opens the app"), who took the
recommendation on all four decisions. Measuring for the spike changed one of them (D3, hosting):
the bundle is too big for Supabase's free plan, so it moves to GitHub Releases. See "Capacity".
Nothing reaches a student yet: the plugin is not in the app.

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
2. **The pointer: one Supabase row, `live_bundle`** (a few hundred bytes per read). It holds the newest bundle's version, the
   native compatibility number it needs (below), its download URL, its signed SHA-256 checksum
   and its session key. Public anonymous read, written only by the release pipeline. Same
   pattern as `critical_app_version`: a row, not a file on a CDN, so publishing and pulling a bundle take
   effect at once. A jsDelivr file can stay cached for hours, which would defeat the point.
3. **The bundle: an asset on a GitHub release of this repository**, `live-v5.8.2`, one immutable
   file per version. GitHub: "There is no limit on the total size of a release, nor bandwidth
   usage" (About releases), so no egress bill, where Supabase's free plan cannot carry one
   release (see "Capacity"). The link to an asset never changes, so caching does not matter:
   only the pointer has to be fresh, and it stays in Supabase. GitHub's acceptable use policy
   still reserves throttling for "significantly excessive" use; at about 50 GB a month reIS is
   far from that, but it is the reason the URL lives in the row and can be switched to another
   host without an app release.
4. **The signature: the plugin's own Encryption V2.** The public key goes in the plugin's
   `publicKey` setting in `capacitor.config.ts`, compiled into the shell. The release job
   encrypts each bundle and signs its SHA-256 with the private key, which exists only as a
   GitHub secret in a protected environment. The plugin installs a bundle "only when its
   checksum and session key were produced with the matching private key". On a mismatch it
   deletes the download and stays on the bundle it has. Whoever controls the Supabase row or the
   GitHub release still cannot run code on a phone without that key. (The encryption itself hides
   nothing: the key that decrypts is in the app. Signing is what matters.)

### Which apps a bundle may go to: every app at or above a minimum

The point is parser fixes, and the phones that most need one are the ones that skip store
updates. So a bundle does not go only to apps with exactly the native code it was built
against: **it goes to every app at or above its minimum native version** (agreed 2026-12-09).

- A constant `NATIVE_API = <n>` is compiled into each shell. A guard test hashes the native
  surface (the native package versions in `package.json`, `native/`, `ios/App/App`,
  `android/app/src/main`, `capacitor.config.ts`) and fails when the hash changes without the
  constant being bumped.
- **The web code tolerates older shells.** Every call to a plugin that not every live-update
  shell has is guarded with `Capacitor.isPluginAvailable()`: on an older shell the feature it
  belongs to is hidden, never broken. A guard test lists the plugins the first live-update
  shell has, and fails when web code calls any other plugin unguarded.
- **Each bundle carries a minimum** (`min_native_api` in the row): the oldest shell it runs on.
  Normally that is the first shell with the updater, so a bundle reaches every phone that has
  one. It is raised only when web code cannot work at all without a newer native piece, which
  a parser fix never needs.
- A phone takes a bundle when its shell's `NATIVE_API` is at or above the bundle's minimum.

**Phones that never installed a shell with the updater cannot be reached this way**, including
the ones on 5.6.0 today. They need one more store update; "Nová verze reISu" and the critical
pop-up stay for them. From that update on, every parser fix reaches them without the store.

### On the phone (`src/mobile/liveUpdate.ts`, phone tree only)

At start and on return to the app, next to `checkAppUpdate()` in `capacitor/startApp.ts`:

1. Read `live_bundle` anonymously. A failed read means "no update", never an error shown.
2. If its version is newer than the running bundle, the shell's `NATIVE_API` is at or above the
   bundle's minimum, and it is not the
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

**Pulling a bad bundle:** set `live_bundle` to a "built-in" marker that tells phones to reset to
the bundle that shipped in their shell (`reset()`), or publish a fixed version. A single SQL
update, like the critical version. The phone never takes a version at or below the one it runs,
so whoever controls the row cannot push an older signed bundle back onto phones (the plugin
itself also refuses anything below the shell's built-in version).

### In the release run (`ship.yml`)

A new job, **Live bundle**, after **Database** and in parallel with the stores: build
`dist-capacitor` with the same command as the store builds, zip it, sign it
(`scripts/live-bundle/sign-bundle.ts`), attach it to a `live-vX.Y.Z` GitHub release (the repo
already publishes releases for the test APKs), then update `live_bundle`. It runs on every release (**D1**). Because it does not wait for App Review,
a native-compatible phone has the release within minutes of the merge. Like the other jobs it
is idempotent: a release that already has its asset is not uploaded again, and the
summary table gets one more row.

**The stores keep getting every release.** Live updates add a path; they remove none. A fresh
install from the store starts with the shell's built-in bundle, so the store build has to stay
current, or every new student would start on old code and wait for a download. A release that
changes native code (a plugin, a permission) can only arrive through the store. And App Review
keeps seeing every version, which is what keeps D1 within Apple's rules. What changes is the
order: the phones that can take the bundle have it within minutes of the merge, and the store
update a few days later brings the same code built in. The extension is untouched: Chrome and
Firefox review and deliver it as now.

### Parser fixes ship on their own (agreed 2026-12-09)

A parser fix is always web code (`src/api/`, `src/utils/parsers/`), so it can always go out as a
live update. It must not wait for whatever else is on `test`: of the 16 phone releases since
September, 12 carried native changes, and a fix inside one of them reached phones only through
the store. So:

- The fix is made on a branch cut from the **released** code (`main`), reviewed like any PR, and
  released alone. Its bundle needs nothing native, so its minimum is the first updater shell
  and it reaches every phone that has the updater within minutes of the merge.
- The same fix is merged into `test` too, so the next regular release keeps it.
- It still goes to the stores and to Chrome and Firefox in the same run: the extension has no
  other way to update, and new installs should start with the fix.

This needs one change to the release gate, which today lets only `test` into `main` (see
**D5**).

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

- **New flow: `live_update_check`** in `privacy/disclosures.ts`. Two anonymous reads: the
  `live_bundle` row from Supabase and, when there is a new one, the zip from GitHub (github.com,
  which redirects to its download host). No identifier and no version, the same shape as the
  `critical_app_version` exemption; GitHub sees the device's IP address, as the App Store lookup
  does. Policy row: "Checking for a
  fix to reIS (mobile app only) — the app starts or you return to it — nothing about you".
  Apple/Play labels: no new data types.
- **Capgo's cloud off.** By default the plugin talks to `plugin.capgo.app` for updates, channels
  and statistics. The statistics include a device id and health signals (crashes, ANRs, memory
  warnings), and Capgo's `/updates` keeps device data. Config: `autoUpdate: false`,
  `statsUrl: ""` (the documented way to turn statistics off), and `updateUrl` and `channelUrl`
  set to `""` too. The plugin's source settles what its docs leave open (see "Spike results"):
  with those set it sends nothing anywhere on its own. A guard pins the config,
  and `check:app` already fails a build that calls an unexpected host at boot. reIS never calls
  `getDeviceId()`.
- **Signing key.** A new secret `LIVE_BUNDLE_SIGNING_KEY` in a GitHub environment `live-bundle`
  that only `ship.yml` on `main` can use. Dominik makes the key pair once, offline, and keeps a
  copy of the private key off GitHub. Rotating it means a new shell release, since the public
  key is compiled in.
- **Who can write the row:** only `service_role`. RLS gives `anon` select only. The release job
  uses a service-role key scoped to this job's environment; the GitHub release is made with the
  run's own `GITHUB_TOKEN`.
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

## Capacity (measured 2026-12-09)

**Supabase.** The `reIS` organization is on the **Free plan**, and its quota is shared by both
of its projects (`reis-notifications` and `rebyt`): **5 GB uncached + 5 GB cached egress a month**,
1 GB of storage. Exceeding it brings Supabase's Fair Use restrictions, which can mean a 402 for
every API request of the organization: Novinky, notifications, the daily count, the critical
version, everything reIS reads from Supabase. Pro is $25 a month with 250 GB + 250 GB.

**The bundle.** `npm run build:capacitor` gives 8.4 MB in 190 files; zipped, **3.0 MB**
(3,001,986 bytes). The biggest parts: the main chunk (1.9 MB), the PDF worker (1.3 MB), the PDF
viewer (0.7 MB), the 3D building view (0.7 MB).

**The students** (`daily_active_usage`, phones and iPads only):

| | Installs |
| --- | --- |
| active in the last 3 days | 2,479 |
| active in the last 7 days | 2,811 |
| active in the last 30 days | 3,362 (iOS 2,940, Android 422) |
| active in the last 90 days | 3,928 |

They opened the app about 99,000 times in 30 days (some 3,300 a day). Releases: 7 in September,
4 in October, 5 in November, so about 5 a month.

**What one release would cost**, everyone active in 30 days downloading it once:
3,362 × 3.0 MB ≈ **10 GB**. At 5 releases a month, **about 50 GB a month**, growing with the next
semester's installs. The pointer row is small: 99,000 opens, plus returns to the app, at about
1 KB a read is **0.1 to 0.3 GB a month**.

| | Free plan (5 + 5 GB) | Pro plan (250 + 250 GB) | GitHub Releases |
| --- | --- | --- | --- |
| pointer row, ~0.3 GB/month | fits | fits | n/a |
| bundles, ~10 GB per release | **one release exceeds the whole quota** | fits, about 25 releases a month | no bandwidth limit stated |

Hence D3 as revised: the row stays on the Free plan; the zip goes to GitHub. Delta updates
(downloading only the changed files, which the plugin supports) would cut the size per release,
but they skip the whole-zip checksum (see "Spike results"), so they are not used.

## Spike results (2026-12-09)

Done in a cloud container, without a phone. Plugin read: `@capgo/capacitor-updater` **8.54.2**
(latest v8; MPL-2.0; peer `@capacitor/core ^8`).

**From the plugin's source** (iOS Swift and Android Java of 8.54.2):

- **No calls to Capgo.** Statistics go out only when `statsUrl` is non-empty; channel calls only
  from the channel methods, which reIS never calls, and only with a non-empty `channelUrl`;
  `updateUrl` is used only by `getLatest()` and by auto-update, which is off when `autoUpdate`
  is false or `updateUrl` is `""`. Its App Store and Play lookups run only from its own
  update-prompt methods (`nativeUpdatePrompt` is off by default) and are never called by reIS.
  So, with `autoUpdate: false` and the three URLs `""`, the plugin sends nothing on its own.
- **A full-zip download without a checksum is refused** ("Checksum required"), and with
  `publicKey` set the checksum must be a 256-byte RSA block opened by that key. The zip is
  checked against it **before** it is unpacked. A session key is required too.
- **Delta (manifest) downloads skip that whole-zip check.** reIS never passes `manifest`; the
  device code will have a guard for it.
- **Nothing below the shell's built-in version is accepted** (`requireVersionNotBelowBuiltin`).
- **Same origin:** the plugin switches bundles with Capacitor's `setServerBasePath`, which keeps
  the WebView's origin, so IndexedDB should carry over (to confirm on a device).
- **Redirects are followed**, except HTTPS to HTTP (GitHub's download redirect is HTTPS to HTTPS).
- `resetWhenUpdate` defaults to true and is checked against a change of the native build version.

**Signing, tested.** `scripts/live-bundle/signBundle.ts` makes the key pair and signs a bundle;
`signBundle.test.ts` decrypts it the way the plugin does. `scripts/live-bundle/crossCheckPlugin.sh`
compiles the plugin's **own** `CryptoCipher.java` (from the npm package, with Android's Base64
stubbed) and runs it on the real 3.0 MB bundle: **accepted**, decrypted byte for byte, SHA-256
matching; the same bundle signed with another key: **refused**.

**Left for a real iPhone and Android phone** (needs the plugin in a build, so after step 0):

1. A signed bundle from a GitHub release installs, and becomes active at the next return to the
   app, not before.
2. IndexedDB, settings and the stored IS session survive the switch.
3. Withholding `notifyAppReady()` rolls back after 10 s to the bundle that last started.
4. A store update of the shell goes back to its built-in bundle (`resetWhenUpdate`).
5. A network capture during all of the above shows no request to `capgo.app`.

## Decisions (agreed 2026-12-09)

- **D1. Every release, or only fixes?** *Agreed: every release.* The same code is submitted
  to Apple in the same run, so nothing reaches students that Apple will not also review, and
  phones never run a mix of old and new web code. The risk: Apple may read "the release was on
  phones before we reviewed it" as bypassing review when the release carries a large new
  feature. The fallback is "fixes only": a release labelled as a fix publishes a bundle, and a
  feature release waits for the store.
- **D2. When the new bundle becomes active.** *Agreed: at the next cold start or return to the
  app, never immediately.* Switching while the app is open reloads the screen under the
  student. The cost: a fix lands one app-open later.
- **D3. Hosting.** *Agreed: Supabase row plus Storage; revised after measuring to the row in
  Supabase plus the zip on GitHub Releases.* One release would use the whole free egress quota of
  the organization (see "Capacity"). The worry about GitHub was a cached "latest" link; with
  the pointer in Supabase and one immutable asset per version, there is no such link.
  To be confirmed by Dominik, as it changes his choice.
- **D4. Staging channel.** *Agreed.* A second row, `live_bundle_test`, read only by builds made with
  `VITE_LIVE_CHANNEL=test` (Dominik's phone via `push-to-phone`), so a bundle can be tried on a
  real phone before every student gets it.

- **D5. A path for hotfixes into `main`.** *Open.* `release-gate.yml` refuses any head but `test`.
  Proposed: also allow a `hotfix/*` branch cut from `main` whose diff touches no native file (the
  same hash as `NATIVE_API`), with the same CI and `check:app` requirement, the version bump and
  release notes as now, and `main` merged back into `test` afterwards. Dominik decides.

## Steps

0. **The key, first.** Dominik runs `npx tsx scripts/live-bundle/sign-bundle.ts --keygen <dir>`
   on his own machine, keeps the private key off GitHub, and adds it as the secret
   `LIVE_BUNDLE_SIGNING_KEY` in a `live-bundle` environment. The public key goes into
   `capacitor.config.ts`. **The plugin enters the app only together with the public key:** a
   shell that ships without it can never check a signature, and those phones would have to be
   left out of live updates for good.
1. **Spike:** desk part done (above). Device part: the five checks above, on a test build.
2. **Native surface guard:** `NATIVE_API` plus the hash test, the guard that web code calls
   newer plugins only behind `isPluginAvailable()`, and
   `src/test/guards/extensionHasNoLiveUpdate.test.ts` (the extension never imports the plugin,
   with the reason above), and a guard on the plugin config (no Capgo URLs, `publicKey` set).
3. **Device side:** `src/mobile/liveUpdate.ts` with a pure decision function
   (`utils/liveUpdateDecision.ts`, test first), `notifyAppReady()` after boot, the
   `appUpdateOffer` version fix, the disclosure, and the migration (`live_bundle` and
   `live_bundle_test`, RLS, additive).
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
