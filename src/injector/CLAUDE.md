# Host Integration Contract

The extension uses a **push-based postMessage IPC** for its injected host. There are exactly two execution contexts: the **content script** (runs on the host page, has auth cookies) and the **iframe app** (chrome-extension:// origin, no auth cookies). Data always flows content script → iframe, never the reverse.

> There is exactly **one** injected host. A second one (WebISKAM) existed until
> the integration was removed; if you add another, see *Adding a host* below.

## IS Mendelu (`is.mendelu.cz`)
| Role | File | Responsibility |
|------|------|----------------|
| Content script entry | `entrypoints/content.ts` | Registers `handleMessage`, calls `startInjection()` |
| Iframe injection + queue | `injector/iframeManager.ts` | `injectIframe()`, `markIframeReady()`, `sendToIframe()` |
| Sync triggers | `injector/syncGate.ts` | `startSyncService()`, `requestSync(reason)` — the one gate every sync passes through |
| Data fetching | `injector/syncService.ts` | `syncAllData()` → `sendToIframe(REIS_SYNC_UPDATE)` |
| Per-resource freshness | `injector/syncTtl.ts` | `ttlGated()` — volatility tiers, so a run fetches only what is due |
| Message routing | `injector/messageHandler.ts` | Handles `REIS_READY` → flush queue; handles actions/fetch/data |
| Iframe bootstrap | `entrypoints/main/main.tsx` → `hooks/useAppLogic.ts` | IDB hydration → signal `REIS_READY` → listen for `REIS_SYNC_UPDATE` |
| Skeleton guard | `store/slices/createSyncSlice.ts` | `handshakeDone` / `handshakeTimedOut` (10s) unblock skeletons |

## "Open in IS" links to IS home (`#reis-off`)

The content script injects reIS on IS's home page, so a plain link there
reopens reIS (an IS outage notice has no link of its own and used to do exactly
that). A link that must show the real IS carries the fragment `#reis-off`;
`content.ts` returns before hiding the page, injecting or syncing when
`isReisOff(location.hash)`. `utils/reisOff.ts` (imports only `utils/school`, already in the content script's graph) owns the marker,
the dashboard path list and `openInRealIs(url)`; `sniper.ts` shares the path
list, and `isNoticeRows` wraps every Novinky IS notice link. A fragment never
reaches IS. The sidebar's "Dashboard" item deliberately keeps linking to the
injected home: reopening reIS is its job. The bypass lasts one page load.

## Storage is split across TWO origins

`IndexedDBService` is one module, but IndexedDB is origin-scoped and this
extension runs it in two places:

| Context | Origin | What it stores there |
|---|---|---|
| Iframe app | `chrome-extension://<id>` | everything the UI hydrates from |
| Content script | `https://is.mendelu.cz` | `meta.reis_user_params`, `classmates`, `past_semester_*` (written by `injector/syncService.ts` and `utils/userParams.ts`, which run in BOTH contexts) |

So `reis_db` is two databases with the same name, and neither can read or
clear the other. Consequences that have already cost a bug:

- A wipe from the iframe (`proxyClient.logout()` → `IndexedDBService.clearAll()`)
  empties the iframe's half only. The host-origin half is cleared by
  `injector/hostSignOut.ts`, which is the only context that can.
- Uninstalling the extension does **not** clear the host-origin half: that
  storage belongs to is.mendelu.cz, not to the extension.
- Anything that must hold for "the student's data is gone" has to be done in
  both contexts, or in a module that runs in both — `getUserParams()`'s
  identity check is the latter.

## Sync scheduling (IS Mendelu, shared with the mobile app)

`syncAllData` is never called directly — every trigger goes through
`requestSync(reason)` in `injector/syncGate.ts`, and both platforms share it.

| Reason | Fired by | Foreground-gated | Subject to `MIN_SYNC_GAP` | Clears TTL stamps |
|---|---|---|---|---|
| `boot` | `startSyncService()`, first `REIS_REQUEST_DATA('all')` | no | no | **yes** |
| `tick` | the `SYNC_INTERVAL` timer | yes | yes | no |
| `poke` | `bgPokeListener` (background alarm) | yes | yes | no |
| `resume` | Capacitor `resume` | no — resume *is* foreground | yes | no |
| `user` | `trigger_sync` action, post-re-login resync | no | no | **yes** |

- Automatic runs also take a per-origin Web Lock (`SYNC_LOCK_NAME`) with
  `ifAvailable`, so where Web Locks exist, N open IS tabs never crawl at the same time. `boot`
  and `user` queue for it instead, bounded by `SYNC_LOCK_WAIT_MS`.
- `boot` and `user` are the **full crawls**: both mean "fetch everything, now",
  both clear the TTL stamps, and only one runs at a time — a second such request
  joins the one already going (`fullCrawl`, which spans the lock wait as well as
  the run) rather than queueing a duplicate behind it. Automatic runs are
  partial, so they never stand in for one: a `user` request waits for an
  in-flight tick to finish and then runs its own.
- `syncTtl.ts` holds its stamps **in memory on purpose**: a fresh content script
  starts empty and does one full crawl, so a skip can never leave a surface with
  no data. A resource is skipped only when this context already holds the value
  *and* the stamp is young.
- Adding a fetch to `syncAllData`? Wrap it in `ttlGated` with the tier that
  matches how fast it really changes. `TTL.HOT` (never skipped) is for grades,
  submissions and exam terms only.
- **Phase 3 crawls the current semester only.** `subjects.data` has been
  through `mergePastSubjects` by then, so it holds every subject the student
  ever enrolled in — and each entry costs a recursive, paginated file crawl
  plus a syllabus. `subjectScope.ts` narrows it to `currentSemesterCodes`
  (captured before the merge), falling back to the whole map when the semester
  is unknown, so a skip can never leave a student with no files. Past subjects
  are fetched when one is opened: `createFilesSlice`, `createSyllabusSlice` and
  `fetchClassmatesPriority` each own that path already.

## Adding a host

**Another UIS school is not a new host.** VŠE, ČZU and the other UIS schools in
`utils/schoolProfiles.ts` run this same app at another origin: one more profile
row, nothing below. The content script installs the school from the page's host
(`injector/installSchoolFromPage.ts`), the iframe from `?school=`
(`injector/frameUrl.ts` → `entrypoints/main/installSchoolFromUrl.ts`), and
`BASE_URL`, the origin checks and the IndexedDB name (`reis_db@<id>`) follow
the installed school. What follows is for a different system (WebISKAM was
one), which needs its own family of everything.

Create `injector/<host>Injector.ts`, `injector/<host>SyncService.ts` and
`injector/<host>MessageHandler.ts`, a `<HOST>_*` message-type family in
`types/messages/`, a store separate from `useAppStore`, and iframe bootstrap
logic — then add the origin to `utils/trustedOrigin.ts`, `host_permissions`
and `web_accessible_resources`.

Budget for the cost the WebISKAM integration actually carried: a second
iframe app, a second store, a parallel message schema, and an `isHost` prop
threaded through every component the two iframes shared.
