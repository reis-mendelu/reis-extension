# Counters for three open decisions (2026-12-10)

## Why

Three decisions are open, and the counters reIS keeps cannot settle any of them:

1. **What the map is for.** `map_dwell_3s` says a device looked at the map for 3 s. It does not
   say how the student got there. The weekday shape (Mon–Wed ~1,100 sessions a day, Saturday 260)
   points to "finding my room", but that is a guess. The answer decides whether map work goes
   to navigation (room coverage, floors) or to events (Signal, Dominik and Tonda, 2026-12-08).
2. **Whether system notifications work.** Novinky counts views and clicks inside the app. The
   lock-screen notifications (#720, #722, #628) have no counter at all. Nobody can say how many
   installs have them on, or whether anyone taps an exam reminder.
3. **How registration goes in January.** Only `registration_send` and
   `registration_exemption_send` exist. Without the funnel, the first real round cannot be read
   afterwards, and a number nobody counted at launch cannot be recovered (CLAUDE.md, "Count
   what you ship").

## Goals, non-goals

- **Goal:** each decision gets one or two numbers that answer it, read next to the daily active
  installs per platform.
- **Non-goal:** an admin dashboard for them. The labels show in the existing stats panel through
  `featureSignalLabels.ts`; nothing else in the console changes.
- **Anti-goal:** anything that tells which student, which room, which event or which subject.
  Every counter here is the existing install-level label (install id + school + fixed label),
  latched once per app session, one row per install per day (`docs/feature-counters.md`). No
  new table, no new identifier, no join beyond the one the policy already discloses.

## Approaches considered

| | What | Trade-off |
|---|---|---|
| **A (chosen)** | New labels in `FEATURE_SIGNALS`, nothing else | Same pipe, same disclosure shape, one migration. Answers "how many installs did X today", not "how many times". |
| B | A rollup table with no install id (like `event_map_views`), e.g. misses per building | Gives per-building demand, but a new table, RPC and disclosure for a number the timetable export already gives (73.5% of lessons open a room, per building in memory `map-room-coverage-goal-95`). |
| C | Event logs with timestamps (delivery delay, tap delay) | Would measure the friend's 3-hour delay, but it is behavioural data per install. Out by the privacy rules. |

Claude's call: A. B only if the plain miss label turns out too coarse.

## The labels (16)

### 1. Map: how the student got there (both trees)

| Label | Fired when | Call site (today's code) |
|---|---|---|
| `map_from_lesson` | a lesson's room is shown on the map | `useShowLessonOnMap` (phone: agenda pin, "Trasa →", week sheet); `CourseMeta` room button (extension) |
| `map_from_tab` | the student opens the map itself | phone tab bar → `setMobileTab('map')` from the bar only; extension `Sidebar` map item |
| `map_from_person` | a teacher's office is shown on the map | `PersonSheet` (phone); the extension's equivalent if one exists, else pinned phone-only |
| `map_from_event` | an event is opened on the map from outside it | a Novinky row (`useOpenNotification`, both trees), a society notification tap (`novinkyTaps.ts`), the calendar's day events (`DayEventsSheet`) |
| `map_room_searched` | the map's own search lands on a room | `MapScreen` search handler (phone), `RoomSearch` (extension): the `roomRef` / `placedRoom` branches |
| `map_event_opened` | an event is opened on the map, from anywhere, pins included | next to the existing `trackMapEventView` calls (`EventLayer`, `MapEventsSection`, `useEventSteps`) **and** at the three `map_from_event` sites; never in `focusEventById` itself, which the admin console's list also calls. One tap reaching two sites still counts once: the session latch dedupes the label |
| `map_room_not_on_plan` | a lesson's room resolves to a building or campus only, or to nothing | `focusRoomByCode` in `createMapSlice.ts`: the `lookupRoomPlace` branch and the unknown branch, not for online rooms (`isNonPhysicalRoom`) |

- The label goes at the **entry**, not in `focusRoomByCode`, which room search inside the map
  also calls. `map_room_not_on_plan` is the exception: it is about the lookup, so it lives
  there, but only when the call came from a lesson. Pass the origin as an argument; don't
  re-derive it.
- `map_from_tab` alone mixes "opened the map to find a room" with "opened it to look at
  events". `map_room_searched` and `map_event_opened` split it.
- **`map_event_opened` and the no-join rule (Claude's call, Dominik to confirm).** It says
  *that* an install opened an event on the map that day, never *which*. The per-event count
  stays in `event_map_views`, which carries no install id, so the two still cannot be joined
  (CLAUDE.md, "What reIS still sends", items 4 and 5). Without it, "how many students use the
  map for events" can only be guessed from event totals.
- `map_dwell_3s` stays as the total. Entry labels count taps, even ones that leave in under
  3 s. That is wanted: a pin tapped and left at once is still a student who needed the room.
- Reading (every number here is **installs per day**, not taps or sessions): the denominator is
  the distinct installs with any map label that day (`map_dwell_3s` or any `map_*` above),
  computed as a union in SQL, so a short lesson visit that never reached 3 s is still in it and no
  share can pass 100%. `map_room_not_on_plan` ÷ `map_from_lesson` is the share of **installs
  that hit at least one missing room**, not a per-lookup miss rate. The 95% room-coverage figure
  stays measured from the timetable export; this label only says whether students actually run
  into the gaps.

### 2. Notifications: on, and tapped (phone/iPad only)

| Label | Fired when | Call site |
|---|---|---|
| `notifications_granted` | the system says notifications are on | `refreshNotificationStatus` (`src/mobile/notificationPermission.ts`), status `granted` |
| `notification_tapped_exam` | an exam reminder is tapped | `installNotificationTaps` (`src/mobile/notificationTaps.ts`), by `extra.kind` |
| `notification_tapped_novinky` | a Novinky notification is tapped | same |
| `notification_tapped_deadline` | a deadline reminder (box, registration) is tapped | same |

- `notifications_granted` is a **state**, counted once per **calendar day**. The session latch in
  `featureUsage.ts` is keyed by signal and school, not date, so an app left alive overnight would
  never count day two. This label gets a date-aware latch (`signal@school@YYYY-MM-DD`, local date),
  an option on `trackFeatureSignal`, not a change for the other labels. So
  "installs with notifications on" ÷ "native installs active that day" is the share. It runs at
  launch and resume, which already happens.
- Taps that cold-start the app: `trackFeatureSignal` needs the platform (install id), the
  school and the Supabase client, not the store. `capacitor/startApp.ts` imports
  `installCapacitorPlatform` first (line 5) and installs the tap listener later (line 136), so
  the platform exists when a retained cold-start tap is delivered. The builder adds a test
  that a tap delivered at listener install still counts, so a reorder cannot drop these silently.
- iOS provisional authorisation is not used in the code today (no `provisional` anywhere in
  `src/mobile`), so `granted` means banners can show. If provisional is added later, it needs its
  own label, because provisional notifications go quietly to Notification Center.
- **Not counted, by design:** when a notification was delivered, and how late. The OS does not
  tell the app about delivery, and a timestamp per install is approach C. The 3-hour report
  stays a device test.
- Phone-only: the extension is bell-only (Chrome's `notifications` permission would switch it
  off at update, memory `notification-model-decided`). Pin all four in `PHONE_ONLY` of
  `screenSignalsHaveBothTrees.test.ts` with that reason.

### 3. Registration: the funnel (phone/iPad only, like registration itself)

| Label | Fired when | Call site |
|---|---|---|
| `screen_registration` | Registrace is opened | `openRegistration` (`createRegistrationSlice.ts`) |
| `registration_added` | a send ended with at least one subject in IS | `sendOutcome` result: `added.length > 0` |
| `registration_refused` | a send ended with at least one subject refused | `refused` grew in this send |
| `registration_unsent` | **this** send left a pick IS did not answer and did not defer (Zkusit znovu) | `sendOutcome`: the `unsent.push` branch for a pick in this send's `result.results`; never from `send.phase`, which also carries leftovers from earlier sends |
| `registration_send_late` | a pick chosen **before** its window opened went out more than 2 min after the window's start | the sender: the faculty window's own `start` (`RegWindow.start` via `isTime`) on IS's clock (`clockOffset`), never `pickOpensAt`, which returns "now" for an open window. Unknown start, or a pick added after the opening (Přidat "odejde hned"): not counted. The pick needs the time it was chosen; add it to `RegPick` if it is not stored |

- With the existing `registration_send`, this gives: opened → sent → added / refused / unsent,
  and how many sends went late because reIS was not open at the opening (decision 5, call 11).
  Late sends are what the "keep reIS open" copy is about.
- 2 min is Claude's call: the sender fires within seconds of an opening when reIS is open, so
  anything past 2 min is a reIS that was closed or asleep. Reversible.
- Fire from the slice where the outcome is applied, not from components, so the Přidat
  "odejde hned" path counts the same way.
- Phone-only by the existing decision (`desktopHasNoRegistration*.test.ts`); pin in `PHONE_ONLY`
  with that guard as the reason. When the extension gets registration (spec piece 5), the
  labels move into shared code with it.
- **Which round it can capture.** PEF's first wave was 2026-12-09 (the first live send, 02:45),
  so this release cannot catch it. Whether other faculties' windows or a later change round are
  still ahead this semester is **not checked** (it needs a read of IS's windows table in
  Dominik's own session). Realistically, the first round these labels see is the next
  registration after the release reaches the stores. Ship it in the next release anyway, and
  apply the migration first (an unknown label is dropped silently).

## What every label still needs (from `docs/feature-counters.md`)

1. `FEATURE_SIGNALS` entry with a one-line comment.
2. One migration widening the whitelist in the function **and** the column check, additive only.
3. Both trees or a `PHONE_ONLY` pin (above).
4. `privacy/disclosures.ts`: **rewrite** the `feature_counters` sentence, don't just bump the
   number (38 → 54). It counts by category ("twenty-four feature uses … fourteen screens"), and
   `notifications_granted` is neither a use nor a screen. Add policy rows, run
   `npm run privacy:generate`, and expect the line-sensitive policy guard tests to need updating.
   Admin labels go in `featureSignalLabels.ts` + `admin.stats.*` in cs and en.

## Privacy check (Dominik, 2026-12-10: "be sure they don't conflict with privacy and privacy gets updated")

**Against the standing rules** (CLAUDE.md "What reIS still sends", "Error Reporting & Privacy"):

| Rule | How these labels keep it |
|---|---|
| Counters carry the install id, the school and one fixed label, nothing else (item 4) | All 16 are `FEATURE_SIGNALS` labels through `trackFeatureSignal`. No argument carries a room, building, event, subject, notification text or time. |
| Install and event are never joinable (items 4 and 5) | `map_event_opened` and `map_from_event` say *that* an event was opened, never which. `event_map_views` keeps its per-event count with no install id. |
| Nothing about which subjects leaves for reIS (registration spec, "Counting and privacy") | `registration_added` / `_refused` / `_unsent` say only that a send ended that way, never which subject or how many, nor IS's reason text. |
| No error transmission (`noStudentDataLeaves.test.ts`) | `map_room_not_on_plan` and `registration_unsent` are fixed labels, not error types or messages. `logError` stays local. |
| Consent and per-school builds | Inherited: `trackFeatureSignal` asks Firefox's `technicalAndInteraction` toggle first, and the per-school `REIS_SCHOOL=vse` build sends nothing (`writesAllowed`). |

**Two policy sentences these labels contradict, so the build PR rewrites them** (checked against
`docs/privacy-policy-app.md` on `test`, 2026-12-10):

1. **Registration, "We never see which subjects, how many, or what IS answered"** (the
   `registration_send` row). `registration_added` / `_refused` / `_unsent` do tell, coarsely, what
   IS answered. The row is **not released yet** (main is 5.8.1 and has no registration row), so
   nothing already published is broken. New wording: "We see only whether a send ended with a
   subject added, refused or left unanswered, never which subjects, how many, or IS's reason."
   Claude's call, Dominik to confirm in this PR. The alternative that keeps the old sentence
   word for word is to drop those three labels and keep only `screen_registration` and
   `registration_send_late`, which loses the outcome.
2. **Notifications, "nothing is sent anywhere to show them"** (iOS/Android section). Still true:
   nothing is sent to *show* a notification. But a reader would take it to mean notifications
   are not counted at all. Add: "Whether notifications are switched on, and a tap on one (exam
   reminder, Novinky or deadline, never which one), are counted as feature counters, see above."

**What a label could reveal, joined with the daily row** (faculty, base programme, platform,
version: the join the policy already discloses): that an install of, say, PEF B-OI on iOS
looked up a lesson room, opened an event, tapped an exam reminder or had a refused registration
on a day. Nothing about where, which or what. The same holds for every counter shipped so far.

**Updated in the same build PR, or CI fails** (`privacyDisclosures.test.ts`, the
`disclosure-drift` Stop hook):

1. `privacy/disclosures.ts`, entry `feature_counters`: the rewritten sentence and a policy row per
   group ("Map: how you got there", "Notifications on and tapped", "Registration outcome"), each
   naming its labels and what is not recorded.
2. `npm run privacy:generate`, which regenerates the policy table in `docs/privacy-policy-app.md`.
   `PRIVACY.md` section 2 is updated by hand where it lists counters.
3. Store labels: no new data type. The entry already declares Apple "Product Interaction" and Play
   "App interactions" (analytics, linked to the install id, not tracking), and these are the same
   category. The release's `privacy:publish` and store-form step confirm it, and the published
   policy gist is updated at that release (memory `privacy-policy-gist`).

## Pieces

One PR, into `test`: the labels, the migration, the disclosure, the tests. It is small and the
three groups share every file listed above, so splitting it would only make the migrations
conflict. Test-first: each call site gets a test that the label fires once on its path and not
on its neighbour's (room search must not fire `map_from_lesson`; a tap of one kind must not
fire another's label).

## Left to the builder

- Whether the extension has a person → map path (if not, `map_from_person` is pinned phone-only).
- The exact `extra.kind` values, from `examReminders.ts`, `novinkyPost.ts`, `deadlineReminders.ts`.
- How the origin reaches `focusRoomByCode` (an optional argument is the expected shape).

## After a month, read

All in installs per day. Labels are never summed: one install can carry several.

- What is the map for? Distinct installs with `map_from_lesson` **or** `map_room_searched`
  (navigation) against distinct installs with `map_from_event` **or** `map_event_opened`
  (events), each a union in SQL, plus the overlap (installs with both), and each label on its own.
- `map_room_not_on_plan` ÷ `map_from_lesson`: how many lesson-lookup installs hit a gap. Is the
  95% goal the right next investment?
- `notifications_granted` ÷ native actives, and taps per kind: do reminders reach anyone?
- After January's opening: `screen_registration` → `registration_send` → added / refused /
  unsent, and the share of sending installs with a late send. These count installs, not sends:
  an install that sends ten times and is late once is one sending install and one late install.
