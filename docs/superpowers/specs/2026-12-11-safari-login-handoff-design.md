# Signing in to reIS through Safari (iOS): design and prototype

Status: proposal, prototype not yet run on a device. Nothing here is in the app.

## The problem

On iOS the IS login (and ISKAM, ISIC) opens in `@capgo/capacitor-inappbrowser`,
a WKWebView. iOS offers saved passwords there only for domains the app is
associated with (`webcredentials:` plus an `apple-app-site-association` file on
the domain). `is.mendelu.cz` serves no such file (both well-known paths return
404) and MENDELU IT will not add one. So neither Apple Passwords nor Bitwarden
offers the student's IS password, and they go and copy it by hand.

Safari does offer it: it pairs a password with the page's own address.

## Why a plain link cannot do it

Opening the login in Safari is easy. Getting the login **back** is not:

- Safari's cookies are not visible to any app.
- An app learns the result of a browser login only when the site redirects to
  the app's URL (OAuth's redirect). IS has no such redirect, and
  `ASWebAuthenticationSession` returns that same callback URL, never cookies.

## The idea: a Safari Web Extension shipped inside the reIS app

An iOS app can carry a Safari Web Extension. With the student's permission for
`is.mendelu.cz`, the extension's background can read the HttpOnly `UISAuth`
cookie through `browser.cookies` and pass it to its own native handler, which
is part of the same app bundle. `UISAuth` alone authenticates
(`src/platform/sessionToken.ts`), so the app then stores it exactly as after
today's in-app login (`saveStoredToken`) and continues as usual.

### Flow

1. Login screen: **Přihlásit přes Safari** (beside today's button, never
   instead of it). reIS makes a random nonce with a 10-minute deadline, keeps
   both in memory, and opens
   `x-safari-https://is.mendelu.cz/system/login.pl?lang=cz&reis_handoff=<nonce>`.
   The `x-safari-https` scheme (iOS 17+) opens Safari even when the student's
   default browser is another one, which has no extensions and could never
   hand anything back. A plain `https` link through `launchInSystemBrowser`
   would go to the default browser.
2. The extension's content script sees `reis_handoff` and arms the background
   with the nonce (10-minute lifetime).
3. The student logs in, with Safari filling the password (or is already logged
   in in Safari, and IS sends them straight on).
4. On the first `/auth/` page the content script tells the background. If it is
   armed, the background reads `UISAuth` and sends `{nonce, token}` to the
   native handler, which writes it, with the time it was written, to a
   Keychain item in a sharing group only reIS's own targets can read.
5. The content script navigates to `reis://login-done?n=<nonce>`. Safari asks
   "Open in reIS?" once; the app opens.
6. The app checks the nonce against the one it made and that its deadline
   has not passed, takes the Keychain item (deleting it whatever happens),
   refuses it if it was written more than 10 minutes ago, checks the token
   against `TOKEN_CHARSET`, and saves it.
7. If the student never comes back (closed Safari, no extension, another
   browser), nothing happens: the request dies with the deadline and today's
   login is still there.

### What keeps it safe

- **The token never travels in a URL.** The return link carries only the nonce.
- **Nothing leaves the phone.** Extension, handler and app are one bundle; the
  Keychain group is prefixed with the team id, so no other developer's app can
  read it. It is `WhenUnlockedThisDeviceOnly` and deleted on first read.
- **Only when reIS asked.** Without an armed nonce from the last 10 minutes the
  extension does nothing, so browsing IS in Safari never signs the app in
  behind the student's back, and a stale hand-off cannot be picked up later.
- **Host permission is `is.mendelu.cz` only.** No other site, no `<all_urls>`.
- Same session, two places: reIS and Safari share one IS session, and a
  sign-out in reIS does **not** end it. `signOutMobile` deliberately clears
  only the app's copy and never calls IS's logout (`src/mobile/signOut.ts`).
  Safari stays signed in to IS until the student logs out there or the session
  lapses. Today `UISAuth` lives only in reIS; with this it also lives in
  Safari, so the sign-out text and the privacy text must say so.

### Costs

- The student must enable the extension once (Settings → Apps → Safari →
  Extensions) and allow it on is.mendelu.cz. Safari's permission prompt reads
  alarming ("can read sensitive information…"). Many will not do it, so this
  is an optional shortcut, never the only login.
- Safari only: Chrome and other browsers on iOS have no extensions. Not on
  Android at all (Android's WebView autofill works differently; out of scope).
- Store review: a second target with its own permissions to explain.
- ISKAM signs in through Shibboleth (`webiskam.mendelu.cz` +
  `alibaba.mendelu.cz/idp`), a different cookie set. Same pattern, later step.
- Privacy: no new data flow off the device, so `privacy/disclosures.ts` should
  not change; `PRIVACY.md` and the policy should still say the extension reads
  the IS login cookie on the device to hand it to the app.

## Unknowns the prototype must answer, in order

1. **Kill test:** does `browser.cookies.get` in Safari on iOS return the
   HttpOnly `UISAuth` for is.mendelu.cz? If not, the idea is dead and we stop.
2. Does `browser.runtime.sendNativeMessage` from the background reach the
   handler on iOS (`ping`)?
3. Does a content-script navigation to `reis://…` open the app, and how does
   Safari's confirmation look?
4. Does the shared Keychain item written by the extension read back in the app?
5. Does the MV3 `service_worker` background behave on iOS, or must it be an MV3
   non-persistent `scripts` background?
6. Does `x-safari-https://` open Safari from the app when another browser is
   the default, and does the content script see `reis_handoff` on that page?

## Prototype (`2026-12-11-safari-login-handoff/prototype/`)

| File | Target | Role |
| --- | --- | --- |
| `Resources/manifest.json`, `content.js`, `background.js` | extension | arm, probe, hand-off |
| `SafariWebExtensionHandler.swift` | extension | `ping`; validates and stores `{nonce, token}` in the shared Keychain group |
| `SafariHandoffPlugin.swift` | app | Capacitor `SafariHandoff.take({nonce})` |
| `appSide.ts.txt` | app (sketch) | the button and the `appUrlOpen` handler |

None of it is in the Xcode project or the app build yet.

### Running it (Mac with Xcode, an iPhone)

**Step 1, unknowns 1, 2 and 5 (an hour or less):**

1. `npm run cap:sync`, then open `ios/App/App.xcodeproj` (Swift Package
   Manager, no workspace).
2. File → New → Target → **Safari Extension** (iOS), name `reIS Login`,
   embedded in App. Replace its `Resources/` with the prototype's and its
   handler with `SafariWebExtensionHandler.swift`.
3. Run on the iPhone. Settings → Apps → Safari → Extensions → reIS přihlášení:
   on, and allow is.mendelu.cz.
4. In Safari, log in to IS, then open `https://is.mendelu.cz/auth/?reis_probe=1`.
   A banner says whether `UISAuth` is visible, whether it is HttpOnly, its
   length, and whether the native `ping` answered. The token itself is never
   shown.

If the banner says **NEVIDITELNÁ**, stop here: the idea does not work.

**Step 2, unknowns 3, 4 and 6:** add the Keychain Sharing capability with group
`cz.reis.app.shared` to both targets, an `AppIdentifierPrefix` key with value
`$(AppIdentifierPrefix)` to both Info.plists, the URL type `reis`, register
`SafariHandoffPlugin`, wire `appSide.ts.txt` to a temporary button, and walk the
flow from the login screen.

### If it works

Build it properly: the extension as a target in the repo (`ios/`), the plugin
under `native/`, the button on the phone login screen (phone and iPad; the
extension has no such login), tests for the nonce and the take-once rule, a
guard pinning the host permission to is.mendelu.cz, and the privacy text.
