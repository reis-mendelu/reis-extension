# Podpořit reIS: design

Students on the phone apps can pay reIS a small amount through the App Store or Google Play and get
a supporter badge for 30 days, modelled on Signal's donations. This document is the project's
glossary, decision log, open questions and step queue. Rows marked *(proposed)* are not yet agreed
with Dominik.

Research, outside the repo, in `~/Documents/reis/research/` and Drive `Výzkum/`:
- `reports/Podpora reIS od studentů.md` ([Drive](https://docs.google.com/document/d/1TF5jJeB1xLp1wEP496YVkqZwzCypgOTvp5JEiJDF_s8/edit)): Signal's flow, other apps, store rules, Czech tax and law.
- `research_notes/Podpora reIS od studentů/repo_recon.md`: where each piece goes in this repo, and the traps.

## Sources, in order of authority

1. Dominik's decisions (decision log below).
2. The research report and the repo recon above.
3. Signal's live behaviour (server config and source, read 2026-12-01).

## Glossary

| Term (cz / en) | What it is | Why it exists | Avoid |
|---|---|---|---|
| **Podpora** / support purchase | One payment through the store. It buys 30 days of the Odznak. It does not unlock any feature. | The student's way to say "reIS is worth something to me". Store rules require the store's own billing on phones. | "dar", "donation", "sbírka", "příspěvek": it is a sale, not a gift (tax and the law on public collections). "předplatné": nothing renews. |
| **Odznak podporovatele** / supporter badge | A mark on the student's own Profil, shown while the badge is valid. Only the student on this device sees it. Nothing about it leaves the device. | The thank-you, and the reason to come back when it lapses (Signal's Boost). | "premium", "VIP". |
| **Platnost** / valid until | The date the badge ends: the purchase date + 30 days. A purchase while it is valid adds 30 days to the current end, not to today. | Two purchases must not overlap and waste days. | |
| **Podporovatel** / supporter | A device whose badge is valid now. It is a device, not a person: reIS has no accounts. An iPhone's badge comes back with the Apple ID (restore); an Android reinstall loses it. | The appeal is never shown to a supporter. | "uživatel", "člen". |
| **Výzva** / appeal | The ask, as a Novinky row made on the device, in two windows a year (see the decision log). | Students who would support reIS never open Profil to find the row. | "reklama", "notifikace". |
| **Konec odznaku** / expiry notice | One Novinky row on the first open after the badge ends, with "Obnovit". Shown once per purchase. | Signal's second payment comes from this moment. | |
| **Obnovit nákupy** / restore purchases | *Removed 2026-12-02.* There is no button: on iOS the badge restores itself from the Apple ID's purchase history, read quietly at every start and resume. | Apple asks for a way to restore restorable purchases; the automatic read is that way. | A link or button that asks the student to restore. |

## Decision log

| Date | Decision | Source |
|---|---|---|
| 2026-12-01 | Build Podpořit reIS, Signal-style: a payment buys a badge that lapses. Goodwill first; expected money is small (1.5–10k Kč a year). | Dominik, hub session, after the research report |
| 2026-12-01 | **Phones only** (iPhone, iPad, Android). The extension gets nothing for now. A guard pins that the desktop tree has no Podpořit. | Dominik: "cut the extension for now, keep only phone" |
| 2026-12-01 | **2–3 taps** from the entry to paid: the entry → "Podpořit za 99 Kč" → the store's own confirm. A choice that would add a tap is cut. | Dominik: "super simple, just two or three clicks" |
| 2026-12-01 | Store billing: iOS **non-renewing subscription** products (a badge that lapses, restorable through StoreKit 2 without a server); Android **consumable** products with the end date stored on the device. Plugin `@capgo/native-purchases` 8.11.2. *(proposed)* | Research report, store rules section |
| 2026-12-01 | No monthly tier at launch: an auto-renewing subscription that unlocks only a badge risks App Review 3.1.2(a). *(proposed)* | Research report |
| 2026-12-02 | **Entry: a chip beside the student's name at the top of Profil**, "♡ Podpořit" without a badge and the badge itself with one. No new Profil row (the 375×667 budget in `storeRatingByTree.test.ts` holds). Taps: chip → "Podpořit za 99 Kč" → the store's confirm. | Dominik, grilling Q1 ("sounds good" to the recommendations) |
| 2026-12-02 | **Three amounts, 49 / 99 / 249 Kč, 99 preselected.** | Dominik, grilling Q2 |
| 2026-12-02 | **The money goes to Dominik Holek as OSVČ**, said in one line on the sheet: "Peníze jdou na provoz reIS (poplatky Apple a Google, domény)." Dominik and Tonda settle between themselves. | Dominik, grilling Q3 |
| 2026-12-02 | **Build and ship right away; there is no accountant and there will not be one.** Merge into `test` when green. The store is the switch: with no products returned, nothing shows. Dominik owns the tax side himself. | Dominik, grilling Q4: "I would start right away, we have and will not have any accountant" |
| 2026-12-02 | **The badge ending is a one-time Novinky row with "Obnovit"**, not a pop-up sheet; the critical-update pop-up stays the only message outside Novinky. | Dominik, grilling Q6 |
| 2026-12-02 | The appeal asks more often than once a year: Dominik recalls Signal asking "maybe once in two weeks". Cadence settled in round 2. | Dominik, grilling Q5 |
| 2026-12-02 | **Appeal cadence: two windows a year**, at the start of each semester (October, March). Within a window the row returns 7, then 14, then 14 days after "Teď ne", so at most 4 asks a semester. Never in the exam period (January, June), never in the first 7 days after install, never while a badge is valid. | Dominik, grilling Q7 (Signal's 5/7/9-day ladder, read from its source) |
| 2026-12-02 | **Launch: one Novinky row at release ("reIS teď můžeš podpořit"), no ladder.** After "Teď ne" the next ask is the March window. | Dominik, grilling Q8 |
| 2026-12-02 | Revolut affiliate stopped: it runs on Impact at £5 per active account (~4–5k Kč a year) and every ad needs Revolut's written approval. | Dominik, grilling Q9 |
| 2026-12-02 | **The sheet says only "Dostaneš odznak podporovatele na 30 dní. Peníze jdou na provoz reIS."** No OSVČ name, no "není to dar", no MENDELU disclaimer on the sheet: the seller's name is on the store's own confirm sheet, and "neoficiální, není spojena s MENDELU" belongs in the store listing. Supersedes the longer money line of Q3. | Dominik: "this is too much information" |
| 2026-12-01 | Nothing about a purchase is sent anywhere by reIS. Purchase counts come from App Store Connect and Play Console; the counters count only screen opens. *(proposed)* | CLAUDE.md "What reIS still sends" |
| 2026-12-02 | Keep Podpořit for the release, knowing that store income makes Dominik an identifikovaná osoba (§6i ZDPH, the same as AdSense creators): a one-time registration through datová schránka, then a souhrnné hlášení for each month with a sale. Dominik does this himself before the first sale. | Dominik, hub: "Keep it" |
| 2026-12-02 | **Product ids `cz.reis.app.support.49`, `cz.reis.app.support.99`, `cz.reis.app.support.249`**, the same in both stores: iOS non-renewing subscriptions, Android one-time consumable products. Prices come from the stores; the sheet shows the store's amount ("99 Kč"). | Dominik, hub (he created the products in the consoles under these ids) |
| 2026-12-02 | **The chip sits on the ID line under the name**, so the identity block grows by ~5 px and Profil keeps its 375×667 budget. With a badge on a 320 px phone it wraps to a line of its own. The supporter chip and the heart use the `error` tone (the theme has no pink token), in DaisyUI classes. | Step 1 build (Claude's call) |
| 2026-12-02 | **A paid badge shows even when the store gave no products** (offline at start), as a chip that cannot be tapped; the "♡ Podpořit" chip needs products. On iOS the Apple ID's transaction history is the record: it is read quietly at every start and resume (no sign-in prompt), and a read that works sets the badge exactly, so a reinstall or a new device needs no tap, a refund takes the badge away, and a purchase is never counted twice. A read that fails keeps the saved badge. One exception: when a buy cannot read the history (offline) or the history does not show the new purchase yet, the app adds the 30 days itself; a later read that still lacks that purchase would take them back, until the history shows it. | Step 1 build (Claude's call) |
| 2026-12-02 | **The first in-app purchase is submitted by hand** with its app version in App Store Connect; `scripts/lib/iosSubmit.ts` keeps refusing submissions with items it did not create (docs/release-pipeline.md). | Step 1 build (Claude's call) |
| 2026-12-02 | **Counter `screen_support`**: the sheet was opened, once per session. Never a purchase. | Step 1 build, per docs/feature-counters.md |
| 2026-12-02 | No 'Obnovit nákupy' link; the badge restores itself from the Apple ID's history at every start | Dominik: 'remove that' |
| 2026-12-02 | **None of the support rows is ever a system notification**; the expiry notice is a Novinky row, never a pop-up. Pinned by `src/test/guards/podporitRowsStayInNovinky.test.ts`; `pushPlan.ts` names the exception. | Dominik, step 2 brief (decision 4) |
| 2026-12-02 | **The launch row and the expiry notice are not asks**: the cap of 4 counts the appeal only. A badge seen valid inside a window ends that window's asks, so a student who paid gets only the expiry notice until the next semester. A clock set back never opens an older window's first ask. | Step 2 build, after review (Claude's call) |
| 2026-12-02 | **The windows' edges.** A semester's first ask comes only in October or March; the ladder's later asks (7, 14, 14 days after each answer) run while the semester lasts, to 31 December and 31 May. An install whose 8th day falls after October waits for March. | Step 2 build (Claude's call) |
| 2026-12-02 | **The launch row is for installs that had reIS before the update** (the store-rating record's first day is older than the first day the step 2 code ran); a new install's first ask is a window. It shows in any month but January and June, December included; a semester's first ask replaces it if it is still open; a device that has or had a badge (on this device) never gets it. | Step 2 build (Claude's call) |
| 2026-12-02 | **An answer is the row's button (it opens the sheet) or "Teď ne".** Seeing the row in Novinky is not an answer: the bell counts each ask once, and only an answer moves the ladder. After any answer, the launch and expiry rows' included, the next ask waits at least 7 days. | Step 2 build (Claude's call) |
| 2026-12-02 | **An unanswered row stays one row**: an ask until its semester ends, the expiry notice until 14 days after the badge's end. The expiry notice shows only within those 14 days (a restore of a long-ended badge says nothing), waits for the products if they did not load (the next open with them shows it), shows in the exam period too, and goes before the appeal. A badge bought while a row is up takes the row away at once, at render time. | Step 2 build (Claude's call) |
| 2026-12-02 | **Off-switch: the constant `SUPPORT_APPEAL_ON`** (`src/utils/supportAppealSwitch.ts`); off, nothing is read, written or shown (`supportAppealSwitch.test.tsx`). It needs a release. The switch without a release already exists: taking the products off sale in both consoles removes the rows, the "Podpořit" chip and the sheet (a badge already paid for still shows). No new request, no Supabase table. | Step 2 build (Claude's call) |
| 2026-12-02 | **No counter for the rows.** The appeal shows only to devices without a badge and the expiry notice only to devices that had one, so an `appeal_*` or `expiry_*` label on the install id would tell Supabase which installs paid. `screen_support` already counts every sheet open, the rows' included; purchases are counted by the stores. | Step 2 build (Claude's call) |
| 2026-12-02 | **The appeal's copy: "Pomáhá ti reIS? Můžeš ho podpořit." with "Podpořit" and "Teď ne"**; the launch and expiry rows use Dominik's words, the expiry row's button is "Obnovit". The rows sit in Novinky under "Nová verze reISu" and the console's questions. App Review's demo never sees a row, nor a row carried over from before it (checked at render time). A tap answers only the row it was made on; a start queued before the tap cannot bring it back. The log (`meta.support_appeal`) outlives a sign-out. | Step 2 build (Claude's call) |

## Open questions (grilling)

Each names the step it blocks.

None left. Reversible details (the badge art, counter labels, demo mode for App Review) are the building session's calls, recorded in its PR under "Claude's calls".

## Steps

| # | Step | PR | State |
|---|---|---|---|
| 1 | A student on the phone can buy a 30-day badge in three taps and sees it on Profil. | #824 | On test |
| 2 | The phone shows the yearly appeal and the expiry notice in Novinky. | #827 | On test |
| 3 | Dominik: register as identifikovaná osoba before the first sale (§6l), then a souhrnné hlášení by the 25th after each month with a sale; Paid Apps Agreement + Small Business Program, the Play payments profile, the products in both consoles (`cz.reis.app.support.49`, `cz.reis.app.support.99`, `cz.reis.app.support.249`: App Store non-renewing subscriptions, Play one-time consumable products), the first IAP submitted by hand with its version (docs/release-pipeline.md), the trader declarations, then the release. | — | Not started (hard line) |

## Testing a purchase without the stores

- **Xcode (iPhone, iPad):** `ios/App/App/Support.storekit` holds the three products. The project has no shared scheme, so select it by hand once: Product → Scheme → Edit Scheme → Run → Options → StoreKit Configuration → `Support.storekit`, then Run on the device. Purchases are local and free, and the chip appears.
- **Dev webapp:** `?support=stub` (or `?support=restore`, which behaves like iOS: a store with a history the badge is read back from) answers with a stub store; DEV builds only.
- **The Novinky rows on the dev webapp:** add `appealDay=2026-10-08` (the day it believes it is), `installDay=2026-10-01` (the install's first day), `supportEnd=2026-10-05T10:00:00Z` (a badge that ended) and `appealReset=1` (forget the log; first load only, or every load starts over). The log stays in the browser between loads: answer the open row ("Teď ne" or its button), then change `appealDay` and reload to walk the ladder (`dev/supportStub.ts`). The render gate reads the real clock, so a walked day shows nothing while the real month is January or June.

## Not in this version

The extension (Stripe or Ko-fi link), a monthly tier, a badge other students can see, gift badges,
an alternate app icon for supporters.
