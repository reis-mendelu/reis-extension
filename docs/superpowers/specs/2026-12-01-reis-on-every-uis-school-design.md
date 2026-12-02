# reIS on every UIS university: design

Agreed with Dominik on 2026-12-01 in a grilling session (seven rounds, Q1–Q28). This record
supersedes the 2026-11-14 decision of **one store listing per school** (`reIS pro VŠE`, built with
`REIS_SCHOOL=vse`). Background research, outside the repo, in `~/Documents/reis/research/`:
`multi-school-architecture.md` (the phased plan this spec follows), `chrome-permission-update.md`
(the permission lab), `czu-dump/`, `vse-dump/`, and the popup write-up in Drive
(`Výzkum/`, 2026-12-01).

## Goal

More installs that reIS can show partners. VŠE and ČZU are where the students are; the smaller UIS
schools come along because they cost little once the first two work.

## Decisions

| # | Decision | Why |
|---|---|---|
| Q1 | The goal is installs for partner deals. VŠE and ČZU matter most. | Size of the student body. |
| Q2 | **One listing**, the existing "reIS", for every UIS school. Separate listings are dropped. | Fifteen store items, reviews and release lanes do not scale. |
| Q3 | Outside MENDELU only the core runs: timetable, exams, subjects and their files, odevzdávárny, study plan. MENDELU keeps everything. | The rest is built from MENDELU's own data. |
| Q4, Q13 | Two tiers. **Verified**: a real dump from one of the school's students passes the replay tests. **Derived**: every other UIS school runs the shared UIS logic as is. A screen that does not parse shows "U vaší školy to zatím neumíme", a link to that page in IS, and the send-page button. | "Built on UIS" does not mean "parses the same" (ČZU audit). |
| Q5 | Expanding is fine. reIS is never pitched against IS4U or Moje studium. | Desktop extension vs phone app: little overlap. |
| Q6 | Extension only. The phone apps stay MENDELU-only for now, maybe later. | Play's 12-tester rule, Apple 4.3. |
| Q7 | There is no `reIS pro VŠE` listing (store search finds none, `CWS_VSE_ITEM_ID` is unset). The per-school build is removed. | Replaced by Q2. |
| Q9 | The daily install count runs at every school with the `school` label only (no faculty or programme outside MENDELU). Reports run at every school. Content (Novinky, societies, map events, venues) stays MENDELU-only. | Per-school counts are the partner number. Released builds read content tables with no school filter. |
| Q11, Q15 | Name stays "reIS". The description stays "Modernizovaný reIS rozšířený pro IS Mendelu" until the counts show other schools use it. | Dominik: don't advertise it before we see traction. |
| Q12 | **Other schools' IS hosts are optional permissions.** MENDELU stays the only required host. A student at another school switches reIS on once from the popup. Dominik asked first for reIS to start on its own; after the lab result below he chose "One click (optional)" (2026-12-01). | Lab, 2026-11-14: a new **required** host installs the update but disables reIS for every default Web Store install until the student accepts (`disable_reasons: [2]`; unpacked and site-restricted installs are exempt); an optional host plus `scripting` updated silently. |
| Q14 | Firefox gets the same build and the same hosts. | No extra cost. |
| Q16–Q19, Q27, Q28 | **Send-page**: a student can send us the IS page behind a broken screen, or every page reIS reads for their school, cleaned on the device, shown to them first, sent only on an explicit choice, kept 30 days at most. At every school, MENDELU included. | The student's own page is the only reliable evidence for a school we cannot log in to. |
| Q20, Q21 | 12 hosts (table below). EUBA and UKF are left out. | Their students study in AiS2, not UIS. |
| Q22 | No Slovak UI. reIS asks IS for `lang=cz` / `lang=en`, which every UIS host serves. | Slovak students read Czech; the parsers see Czech or English labels. |
| Q23 | The first popup has "Otevřít reIS v IS" and the school picker. "Dnes / Brzy" comes later with the Brave storage fix. | The picker is what other schools need to start. |
| Q24 | Verified and derived schools ship in the same release. | A derived school that fails costs nothing and feeds send-page. |
| Q25 | Dominik messages Lukáš Hájek (ČZU, Discord @lukhajek) when a test build exists; Claude drafts it. | ČZU's October dump had no exams. |
| Q26 | The admin console gets one card: daily installs per school. | Every stats function counts MENDELU only today. |

## Schools

Checked live on 2026-12-01: `/system/login.pl` 200, `/auth/` 403 with the login form,
`uisbox.css`, and an about box "Vývoj a provoz zajišťuje IS4U, s.r.o." naming the school.

| School | Country | Host | Tier at launch |
|---|---|---|---|
| MENDELU | CZ | `is.mendelu.cz` | full (required host) |
| VŠE Praha | CZ | `insis.vse.cz` | derived until a current dump passes replay (parser fixes #683–#687 already in) |
| ČZU Praha | CZ | `is.czu.cz` | derived until a current dump passes replay (October dump audited, no exams in it) |
| Panevropská univerzita (PEUNI, formerly VŠPP) | CZ | `is.peuni.cz` | derived |
| VŠ kreativní komunikace | CZ | `is.vskk.cz` | derived |
| ŠKODA AUTO Vysoká škola | CZ | `is.savs.cz` | derived (Dominik confirmed UIS in a browser; bot check blocks curl) |
| VŠ obchodní v Praze | CZ | `is.vso-praha.eu` | derived (not answering on 2026-12-01; included anyway) |
| STU Bratislava | SK | `is.stuba.sk` | derived |
| SPU Nitra | SK | `is.uniag.sk` | derived |
| TU Zvolen | SK | `is.tuzvo.sk` | derived |
| Paneurópska VŠ | SK | `is.paneurouni.com` | derived |
| VŠZaSP sv. Alžbety | SK | `uis.vssvalzbety.sk` | derived |

Left out: EUBA (`is.euba.sk`) and UKF (`uis.ukf.sk`) — admissions only, study in AiS2.
NEWTON — now on Masaryk University's IS.

## How it works

### 1. The school comes from the page, at runtime

Replaces the build-time `VITE_REIS_SCHOOL` (`src/utils/school.ts`) and the bundle text swap
(`scripts/isHostSwap.ts`).

- `SchoolProfile` (today `src/utils/schoolProfiles.ts`) gets one row per host above and a
  `tier: 'full' | 'verified' | 'derived'`. Verified and derived rows use the existing `generalUis`
  feature set; `reports` and `usageCounts` turn on for every school (Q9). A row stays plain data
  with no imports: it is in the content script's graph.
- What the tier changes at runtime: nothing in what is fetched or shown. It decides only (a) the
  wording of the unreadable state ("zatím neumíme" vs "něco se pokazilo") and whether Profil
  offers "Pomozte reIS s vaší školou" (derived only), and (b) which schools have a replay test that
  CI runs. A school moves from derived to verified in a PR that adds its anonymised dump.
- `installSchool()` runs first in every entry point, like `capacitor/main.capacitor.tsx:1-2`:
  the content script from `location.hostname`, the iframe from a `?school=` parameter added where
  the iframe URL is built (`src/injector/iframeManager.ts`), the phone and `mcp/` as MENDELU.
  Unknown means MENDELU.
- `BASE_URL` and the origin checks (`src/utils/trustedOrigin.ts`,
  `src/api/proxy/trustedOrigin.ts`, `src/injector/isMendeluUrl.ts`,
  `src/api/capacitorTransport.ts`) read the installed school, still with an exact match. A spoofed
  `?school=` fails closed: the iframe expects a different origin from its real parent, so it
  rejects every message the parent sends and gets no data.
- About 93 files name `is.mendelu.cz`. They move to the profile in mechanical slices behind a
  ratchet guard. A missed one still works for MENDELU, so a mistake can only hurt another school.
- The iframe's IndexedDB is per school: `reis_db` for MENDELU, `reis_db@<id>` for the others, so
  a browser with two schools never wipes one for the other (`src/utils/userParams.ts` wipes on a
  student-id change). Dependency: the popup research found that Brave (default) and Chrome with
  third-party cookies blocked deny the iframe IndexedDB at all; that fix is its own task and this
  naming applies to whatever store it lands on.
- The background poke (`src/entrypoints/background.ts`) covers every granted host.

### 2. Manifest and switching reIS on

- `host_permissions` and the static content-script `matches` stay exactly as they are.
- Add `optional_host_permissions` (Firefox MV2: `optional_permissions`) for the 11 other hosts,
  `scripting`, `activeTab` (no warning; lets the picker read the current tab's host to preselect
  the school), and the hosts in `web_accessible_resources.matches`.
- **What the lab has and has not shown.** Tested: optional hosts plus `scripting` update silently.
  Not tested: the `web_accessible_resources.matches` change (inferred harmless: it is not a
  permission), `activeTab`, and the `permissions.request()` grant from reIS's own popup. The lab
  is re-run on the PR 4 build, covering all three, before it merges.
- A **CI check** compares the built manifest (Chrome MV3 and Firefox MV2) with the last `v*` tag:
  required hosts and static matches must be equal; `permissions` may grow only by an allowlisted,
  warning-free entry (`scripting`, `activeTab`), each with its source cited.
- **The popup** gets its own small page instead of `main.html` (which renders as an empty square:
  the app root is full height). It has:
  - "Otevřít reIS v IS": switch to an open IS tab, or open the school's IS.
  - A school picker when reIS does not know the school, preselected from the current tab.
    Picking a non-MENDELU school calls `permissions.request({ origins: [host] })` from that click
    and does nothing after the `await`: the prompt can close the popup, which kills its code.
  - The background registers the content script (`scripting.registerContentScripts`, the same
    `/auth/` patterns) on `permissions.onAdded`, and injects it into IS tabs of that host that are
    already open (`scripting.executeScript`), since registered scripts apply to future loads only.
    It re-registers from `permissions.getAll()` in `onInstalled` and `onStartup`.
- A guard test records that the popup is extension-only (the phone has no toolbar).

### 3. Parsers

- Detect from the markup; fall back only where MENDELU's markup has nothing (the rule #684 and
  `studyPlanHeading.ts` already follow). Look up columns by header name where widths differ.
- **MENDELU's output must not change.** Golden JSON snapshots of every parser over every MENDELU
  fixture (old and new IS design) gate every parser PR.
- A replay harness (`createReplayFetch(dir)` in `scripts/lib/nodeRuntime.ts`) runs the whole sync
  over a school's dump and compares it with a committed snapshot. One vitest per verified school.
- Parser Rules in CLAUDE.md still apply: no parser change without a real page.

### 4. A screen that does not parse

Each core screen distinguishes "IS says you have nothing" from "reIS could not read the page"
(`a338ff89` started this). The second shows "U vaší školy to zatím neumíme", a link to the IS page
behind it, and "Poslat nám tuto stránku". This is in shared components, so both trees get it; the
phone shows it for MENDELU.

### 5. Send-page

1. **Where:** the unreadable-screen state; one more attachment in the Chyba report form; and, in
   Profil, "Pomozte reIS s vaší školou", which sends every page reIS reads (about ten).
2. **What:** the content script (or the phone's transport) fetches that IS page again with the
   student's session, as sync does, and gets the raw HTML.
3. **Cleaning on the device**, one pure function with its own tests:
   - remove `<script>`, `<style>`, hidden inputs and any token-like URL parameters;
   - replace the student's name, student number, login and e-mail (`fullName`, `studentId`,
     `username`, `email` in `UserParams`, `src/utils/userParams.ts`) wherever they appear, and the
     study and period ids (`studium=`, `obdobi=`) in links;
   - remove the date of birth, which `UserParams` does not hold: blank the value of any row
     labelled "Datum narození" / "Date of birth", and any other date in the student's
     personal-data block, by label rather than by value;
   - turn every person link (`osoba.pl?id=…`) and its name into "Osoba 1", "Osoba 2", …;
   - replace remaining e-mail addresses and phone numbers by pattern;
   - keep structure, classes, headers, subject names, credits and grades (Q17).
4. **Consent:** the title "Poslat stránku Kontrola plánu?", one line "Bez tvého jména, čísla
   studia a jmen lidí. Smažeme ji do 30 dnů.", and "Zobrazit, co odešleme" (the cleaned page
   itself, Q28). Odeslat / Zrušit. Nothing preselected (CLAUDE.md: Planet49). No size, no counts
   of what was removed, no paragraph on free text: Dominik, 2026-12-01, "too much text, nobody
   cares to see so much".
5. **Transport:** a new `submit_suggestion_v5` with the page as a compressed attachment, capped at
   about 2 MB per page, with school, page name and app version, no install id. The guard
   (`noStudentDataLeaves.test.ts`) allows it through `src/api/suggestions.ts` only.
   Since 5b the client sends every report through `submit_suggestion_v6` (`p_pages`: one
   page from a screen, or the school's pages in one report; at most 12 pages and 8 MB a report,
   a budget of 30 such reports an hour). v5 stays as it is for released builds.
6. **Our side:** the admin console shows the page with its report. A script turns it into an
   anonymised fixture (a human checks it once more). The page is deleted when the fixture is made,
   or after 30 days by its **own** pg_cron prune aimed at the page attachment, or sooner on
   request. The report around it keeps the existing 2-year retention, so the policy states both.

**Limit, stated in the privacy policy (not on the consent sheet):** cleaning cannot catch free
text (a thesis title, a teacher's note). The preview and the human check are the defence.

### 6. Supabase

- `track_daily_usage_v2` and `track_feature_usage_v2` already take `school` (#688) and store
  faculty and programme for MENDELU only. Other schools send the count with `school` and nothing
  else derived from the student.
- Reports from every school carry `school` (`submit_suggestion_v4` already does).
- **#688 knows three schools only.** `daily_active_usage`, `feature_usage` and `suggestions` have
  `CHECK (school in ('mendelu', 'vse', 'czu'))`
  (`supabase/migrations/20261117130000_school_columns.sql:50,56,62`) and the v2/v4 writers reject
  any other id (`20261117130100_school_writers.sql:33,65,120`). PR 6 widens both to the 12 ids
  (drop and re-add the constraint, additive for released builds).
- No other-school content is written until every build in use reads content through a
  school-filtered RPC or view.
- Admin: one card, daily installs per school (a migration with a read RPC). Every existing stats
  function keeps counting `school = 'mendelu'`.

### 7. Privacy and stores

- `privacy/disclosures.ts`, `docs/privacy-policy-app.md`, `PRIVACY.md` and the published gist:
  reIS works with other UIS schools' IS; the daily count carries the school; send-page as a new
  consent-based attachment with its 30-day retention. Firefox `data_collection_permissions`
  already lists `websiteContent` as optional.
- Store forms (CWS, AMO) are updated by Claude at release (`/release`). The CWS permission
  justification must explain the 11 optional hosts and `scripting` / `activeTab`, since the public
  description names only IS Mendelu; AMO reviewer notes likewise.
- The listing name and description do not change (Q15).

### 8. Removed

`publish-vse.yml` and the `extension-vse` job in `ship.yml`, `scripts/isHostSwap.ts` and
`REIS_SCHOOL`, `zip:vse`, `SchoolListing` and `VSE_PRIVACY_POLICY_URL`,
`docs/privacy-policy-vse.md` (and its gist, unpublished by Dominik).

## Counting (CLAUDE.md "Count what you ship")

New `FEATURE_SIGNALS`, each with the school label: `screen_popup`, `popup_open_is`,
`school_enabled` (a host granted from the picker), `page_sent`, `school_pages_sent`. The
migration that widens the database whitelist for them is PR 6's (below); the disclosure lists
them.

## PR plan

Each PR is small, based on `test`, and leaves MENDELU unchanged.

1. **Proof** — MENDELU golden parser snapshots; the replay harness with the anonymised ČZU
   fixtures; the manifest CI check.
2. **Runtime school** — profiles for the 12 hosts with tiers; `installSchool()` in every entry
   point; `BASE_URL` and the four origin checks; per-school IndexedDB name.
3. **Host refactor** — the `is.mendelu.cz` sites onto the profile, in slices, with the ratchet.
4. **Popup and switching on** — optional hosts, `scripting`, `activeTab`, the popup page,
   background registration and injection, the background poke, counters, the guard. The update
   lab re-run (section 2) before merging.
5. **Unreadable state and send-page** — the state on both trees; cleaning, consent and preview;
   `submit_suggestion_v5` with its 30-day page prune; admin view; then the whole-school mode.
   Disclosures in the same PR.
6. **Per-school counts** — widen #688's school CHECKs and writers to the 12 ids and the feature
   whitelist to the new signals, together with the matching `FEATURE_SIGNALS` entries and admin
   labels (`featureSignalWhitelist.test.ts` requires the two lists to be equal; PR 4 and PR 5
   only add the calls); `usageCounts` and `reports` on for all schools; the admin card; and,
   because other schools now send the daily count and reports, `privacy/disclosures.ts` plus
   `npm run privacy:generate` in the same PR (the published policy text follows in PR 7).
   It depends only on PR 2, so it **merges before PR 4 and PR 5**. Until it lands, other schools
   send nothing at all, because their profiles keep `reports` and `usageCounts` off; the
   counters and send-page that PR 4 and PR 5 add therefore never hit a CHECK that rejects them.
7. **Policy and release** — policy text and gist, store forms, the release.
8. **Remove the per-school build** (section 8), last: the current VŠE tester runs that build until
   the release in PR 7 reaches him.

In parallel, outside the PRs: the VŠE study-plan fix (other options of a group, in its own
session today); a fresh VŠE dump from the current tester and a ČZU dump from Lukáš, each
anonymised into fixtures, which make VŠE and ČZU verified.

## Not in this work

The phone apps and `mcp/` (MENDELU only); the popup's "Dnes / Brzy" list and "Obnovit"; the Brave
IndexedDB problem found by the popup research (its own task); a Slovak UI; EUBA and UKF.

## Dominik's part

- Approve the popup, the unreadable state and the consent screen from screenshots before merge.
- Approve each PR with a migration (5, 6) before merge: merging to `test` applies it.
- Message Lukáš Hájek and the VŠE tester for dumps (drafts provided).
- Unpublish the VŠE privacy gist when PR 8 lands.
- Merge the release PR.
