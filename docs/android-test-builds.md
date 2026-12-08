# Android test builds without a cable

Every push to `test` runs `.github/workflows/android-test-build.yml` (a build
superseded by a newer push is cancelled, so the newest push is what gets published): it builds
the signed release APK (the artifact `npm run android:push` installs) and
publishes it as a GitHub **pre-release** "Test build `<sha>`". About ten
minutes after a merge the phone can have it.

- Signed with the upload key already on the sideloaded phone, so it updates in
  place and keeps the login. If the phone has the **Play** install, it will
  not update (different signing key); that needs an uninstall, so ask first.
- `versionName` is `X.Y.Z-test.<sha>`; `versionCode` is the release's, so a
  test build never outranks a real release. It is not a Play upload.
- The five newest test builds are kept, older ones and their tags deleted.
- The repository is public, so the APK is downloadable by anyone, as the code
  on `test` already is.

## Phone, once (Obtainium)

1. Install **Obtainium** (github.com/ImranR98/Obtainium/releases, or F-Droid).
2. Add app, source `https://github.com/reis-mendelu/reis-extension`. On the add
   form, turn on **Include prereleases** _before_ tapping Add: every build is a
   pre-release, and with the switch off Add finds nothing and creates no app.
3. Settings → turn on background update checks (and unattended updates on
   Android 12+).

After that Obtainium offers each new test build; one tap installs it.

## Same-day check

The latest build is also on
`https://github.com/reis-mendelu/reis-extension/releases`, downloadable in the
phone's browser. The cable route (`npm run android:push`, `push-to-phone`
skill) stays for a branch that is not on `test` yet.
