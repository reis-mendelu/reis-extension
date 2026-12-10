# Subject registration (Registrace předmětů) – design

Date: 2026-12-09. Agreed with Dominik on 2026-12-08 and 2026-12-09; screens redesigned
phase by phase and approved on 2026-12-10.
Mockup of every state (v1): https://claude.ai/artifact/PXi7EUYXNahG6YvdHvAafY
Mockup of the phase redesign (2026-12-10, supersedes v1's screens): https://claude.ai/artifact/61QPhFXGjTk7w7pPnKDVks
(frames P1a–P4b, iPad, light twins; PNGs and the generator with every Czech string in
`research/registrace-redesign-2026-12/`)
IS research (fields, actions, live tests): shared Drive `Funkce/Registrace předmětů/`,
"Registrace předmětů – výzkum IS (2026-12)". Raw HTML of every page state is Dominik's
personal data and stays in his own Drive (`IS snímky/registrace/`).

## Why

Once a semester every student builds next semester's **arch** in IS (`registrace.pl`).
The arch is a **queue**: each row has an insert time and a rank (`Pořadí 22/40`), and
for a subject with a limit, whoever inserts first is ahead. Faculties open an hour apart
in the night (PEF at 2:45), so being first means being awake at 2:45 and finding your
way around a 1990s form. reIS lets the student pick ahead and sends the picks at the
second the faculty opens, while reIS is open.

## Goals

- One screen shows the student's whole registration: what is in the arch, what is
  waiting to be sent, and what is still missing from their plan.
- Lead with the **requirements**: what IS says the student still needs for the next
  semester, group by group ("chybí N"). That is the input a student cares about most.
- Pick from those groups (for Otevřená informatika only from the student's own two
  zaměření), or by searching the whole university.
- Send at the opening second, with fast retries for 5 s, and show per subject what
  happened.
- Remove a subject explicitly, wherever it is.
- Notifications that bring the student into reIS when it matters.

## Non-goals (v1)

- January **zápis** and schedule choice (unseen until January).
- Favourites (the IS star), exception requests (Žádost), prerequisite detail.
- Notifying when a rank changes.
- Schools other than MENDELU.
- reIS for Claude stays read-only: no registration tools there
  (`src/test/guards/mcpStaysReadOnly.test.ts`).

## Anti-goals (a failure even if it works)

- Submitting IS's whole form: the page is one form, and an unfinished subject
  (`EBC-AOS`) has a **pre-checked** box. reIS builds its own minimal POST; it never
  submits the page's form.
- Retrying a subject IS refused. Only "not open yet" and network failures retry.
- A separate top-level screen for each step. Registrace is one screen whose body follows
  the phase (stepper, below); its sub-screens (a group, search, sport) return to it.
- Anything sent anywhere but IS. No server takes part in sending.

## Decisions

| # | Decision | Source |
| --- | --- | --- |
| 1 | A new standalone feature, reached from a row on Předměty that exists only while a registration window is open or announced. Not part of StudyPlanPage. | Dominik 2026-12-08 |
| 2 | **One Registrace screen, phase by phase.** A stepper on top of every Registrace screen: **Výběr → Čekání → Odeslání → V pořadí → Rozvrh** (Rozvrh is the January zápis, greyed, a future phase). The phase comes from state that already exists (`src/services/registration/registrationPhase.ts`) and decides the body and the bottom bar: Výběr the path of requirement groups (P1a), Čekání the opening card (P2a) or the last-15-minutes ring (P2b), Odeslání the send and its to-do list (P3a–P3d), V pořadí the subjects in IS (P4a–P4b). The arch is still called "Zaregistrované"/"v IS", never "arch" or "zapsané". *Superseded on 2026-12-10:* the v1 single page of banner + "Na N. semestr potřebuješ" + "Čeká na odeslání" + "Zaregistrované". | Dominik 2026-12-09 ("make it dead simple"); stepper and phases Dominik 2026-12-10 (approved mockup) |
| 3 | **Výběr is a path, each group its own screen** (mockup P1a–P1e): Povinné, Povinně volitelné, Pro celé studium, Sport and Navíc, each with what IS has (✓) and what waits (clock); a tap opens the group's screen (on the iPad, beside the path). "Přidat jiný předmět" on every Výběr screen opens Navíc, the search. *Superseded on 2026-12-10:* one Přidat screen ordered by requirement. | Dominik 2026-12-09; path Dominik 2026-12-10 |
| 4 | **No Naplánovat button.** Anything in "Čeká na odeslání" is scheduled. | Dominik 2026-12-09 ("I love this") |
| 5 | Sends only while reIS is open. If reIS was closed at the opening, it sends as soon as Registrace is opened, without asking. | Dominik 2026-12-08; simplification 2026-12-09 |
| 6 | Retry: fire at the opening second on **IS's clock**, read from the `Date` header of the `registrace.pl` GET through the same transport as the send (call 8; `serverTime.ts` asks with a bare `HEAD`, which the Capacitor transport does not carry). If that probe fails the screen says the time is the phone's; a new try every 0.4 s, at most 3 in flight, stop after **5 s**. | Dominik 2026-12-08 ("max 5 seconds") |
| 7 | Partial success is the normal case: each subject shows its own result. A refused subject shows IS's reason and a link to the IS page. | Dominik 2026-12-08 |
| 8 | **Per-subject toggles** instead of an Odebrat button on every row: a waiting pick is a ticked box (untick removes it, no question). Removing a subject **already in IS** stays explicit and asks first, through the arch-removal confirm (the place in the queue is lost). Mandatory rows have no toggle. *Superseded on 2026-12-10:* "Odebrat" on every row. *Superseded again on 2026-12-10 (truthful registrace):* every row says **Odebrat**, in Výběr, the queue and V pořadí: a waiting pick goes at once, a subject in IS through the removal confirm (the exact `_mazane_predmety` POST). A row IS gives no removal box for says "IS ho odebrat nedovolí". No checkboxes. | Dominik 2026-12-08; toggles Dominik 2026-12-10; Odebrat everywhere Dominik 2026-12-10 |
| 9 | **Zaměření are cards, only a picker** (rule 3 below): one card per zaměření listing only its subjects offered this semester, later semesters on one grey line; tapping a card only selects it (*since the truthful-registrace PR:* it adds nothing), each subject is added with its own Přidat, and there is **no Změnit**. The choice is still the one Studijní plán stores (`useZameraniPicks`, IndexedDB `subjects_zamerani_picks`; IS does not record it), so a pick in one place holds in both. Other programmes show IS's groups; a credit minimum is shown in credits. A whole-plan group notes a subject the student is enrolled in now. *Superseded on 2026-12-10:* the chooser-then-list with Změnit. | Dominik 2026-12-08, 2026-12-09; cards Dominik 2026-12-10 |
| 10 | No reassurance lines ("jsi přihlášený v IS"). A signed-out student gets the app's existing sign-in handling. | Dominik 2026-12-08 |
| 11 | Both trees: phone/iPad first, then the extension. | Dominik 2026-12-09 |
| 12 | Notifications a, b, c (below), phone and iPad only, each also a Novinky row. | Dominik 2026-12-09 |
| 13 | During the last 15 minutes before opening, with Registrace open, the screen stays on (small native plugin). | Dominik 2026-12-09 |
| 14 | All MENDELU faculties, since everything comes from the student's own page. Tested on PEF and CSA only. | Dominik 2026-12-09 |
| 15 | Talk to IS in Czech only (`lang=cz`): `lang=en` changes both the messages and the arch headers. Known IS messages get reIS's own Czech and English text; an unknown refusal is shown word for word in Czech, marked "IS:". | Dominik 2026-12-09 |
| 16 | One install-level feature counter when a send goes out, with its disclosure. | Dominik 2026-12-09 |
| 17 | **Words on screen:** the arch is "Zaregistrované"/"v IS" ("Registered" in English); **no rank or queue position anywhere** (rule 8 below): a subject within its limit shows its name and "✓ v IS", one over its limit "Za limitem N"; compulsory subjects show no rank either. Every "chybí" names its unit ("chybí 2 předměty", "chybí 3 kr."); the bottom bar shows the semester's credits so far, never a target. Hotovo is an outline button while a requirement is still missing. *Superseded on 2026-12-10:* "22. v pořadí · limit 40". | Claude's call 2026-12-09, from three persona walks; no ranks Dominik 2026-12-10 |
| 18 | **Pro celé studium** ("Skupiny předmětů pro celý plán") counts what the student has already passed and is enrolled in (`SubjectStatus.isFulfilled` / `isEnrolled` in the student's own plan) against the group's minimum. Normally it reads "do konce studia, ne nutně teď" in grey. **In the plan's last semester it is due now:** "To je tento semestr, takže teď", red when something is missing. A current subject that will fill it shows "nic nepřidávej". | Claude's call 2026-12-09, from the live catalogue (B-APS, B-RER, B-FLT, N-OI, N-DESG) |
| 19 | Recognised exchange subjects (`EXA-UP*`, `Uznaný předmět …`) are shown as one row "po výjezdu", without IS's 999 kr. placeholder: Zahraniční mobilita is a real choice. | Dominik 2026-12-09 |
| 20 | A **specializace** comes from IS (shown "podle IS", no Změnit) and its groups join the semester's; a **zaměření** is the reIS pick (decision 9). A rule IS states only in the plan's comment (N-DESG: "aspoň 1 předmět v AJ") is shown as IS's own text, marked "IS:"; reIS does not check it. | Claude's call 2026-12-09 |
| 21 | **Sport** is one more card inside Přidat (decision 3 still holds: it opens a list within Přidat, not a second top-level screen): the 37 subjects IS lists under the faculty "Centrum sportovních aktivit" (catalogue, Předměty dle pracovišť, `fakulta=43980932`), grouped by **where they take place**. The place, what to bring and the description live only on csa.mendelu.cz, so reIS keeps a hand-made table code → place and CSA page, and links CSA's page for the rest. Rules shown: Bc. 3 sports free, NMgr. 2, **for the whole study**; each further one 540 Kč a semester; Posilovna always 1 200 Kč; an unpaid fee blocks the state exams; the hour is chosen at zápis, not now. | Dominik 2026-12-09 ("per the whole study"); rules from csa.mendelu.cz 26228, 26229, 26311, 26317 |
| 22 | **The credit rides with the sport.** The first sport picked in a semester that can carry the credit (any but Posilovna) adds Sport – kredit (KRED) with it, or Sport – Kredit 2 (KRED2) once KRED is done; one row "1 kr. s kreditem" with one line naming the credit subject and a "Bez kreditu" link. A Posilovna picked first leaves the credit for the next eligible sport. Other sports that semester read "0 kr."; after both credits, every sport reads "0 kr.". Posilovna never carries the credit. At most 2 credits per study, one per semester. The sport is sent before its credit, in its own POST, and the credit only once the sport is in the arch (IS requires a sport registered at the same time); this is the one exception to call 3. | Dominik 2026-12-09 ("let's go with that", mockup row 8) |
| 23 | A sport that can carry the credit (not Posilovna) registered **without** it while one is still available (for example straight in IS) shows a warning in Registrace with "Přidat kredit": without it the student gets 0 kr. for the sport. | Dominik 2026-12-09 (mockup 8d) |
| 24 | **Never promise a reminder or a wake-up.** Notifications can come hours late (one reached a friend 3 h late). Čekání's biggest element is the opening time card: "V tu chvíli musíš mít reIS otevřený. Na upozornění nespoléhej, může přijít pozdě." A locked phone does not count as open: "Odemčený telefon, reIS na obrazovce." And: "Když to nestihneš, otevři reIS hned potom, odešle výběr sám (nebo přidej v IS)" (decision 5, call 11). No copy says that sending first puts you at the top ("Pořadí" below). | Dominik 2026-12-10 (rule 1) |
| 25 | **There is always a way to search for and add any subject.** "Přidat jiný předmět" on every Výběr screen, "Přidat jiný předmět · odejde hned" on the result and V pořadí screens. When reIS cannot read the plan groups, P1e: the message, Zkusit znovu, Plán v IS, the picks so far and "Přidat jiný předmět". The layout never blocks a pick. **One search field only (bug 6, 2026-12-10):** it lives on the Přidat screen (Navíc), on top; every other screen has a button that opens it. | Dominik 2026-12-10 (rule 2); one search Dominik 2026-12-10 |
| 26 | **Zaměření are only a picker.** Students sign up for subjects, not for a zaměření. A card lists only the subjects offered this semester; later semesters go on one grey line ("Další v 5. a 6. semestru: …"). A subject already in IS or passed shows "✓ už v IS" / "✓ splněno" and counts toward the card. *Changed by the truthful-registrace PR (2026-12-10):* a tap on a card **only selects it**; it adds nothing and deselecting removes nothing. Subjects are added with their own Přidat, or with "Přidat zbývající N" on a chosen card. A subject already in IS stays unless removed explicitly (decision 8). No Změnit. reIS counts no zaměření. | Dominik 2026-12-10 (rule 3); a tap never adds, Dominik 2026-12-10 |
| 27 | ~~Unticking one subject of a zaměření: the card says "neúplné" and the count drops.~~ *Dropped 2026-12-10 (truthful registrace):* reIS no longer counts zaměření, so there is no "neúplné". What is missing is IS's own "chybí N" for the group (decision 31). | Dominik 2026-12-10 (rule 4); dropped with decision 31 |
| 28 | **Hotovo while a requirement is missing warns but does not block.** | Dominik 2026-12-10 (rule 5) |
| 29 | **Zahraniční mobilita** fills one zaměření slot: "počítá se jako 1 zaměření · po výjezdu" / "Teď nic neregistruješ. Předměty ti uznají po výjezdu." | Dominik 2026-12-10 (rule 6) |
| 30 | **A refused žádost is about one subject only.** The row shows "zamítnuto" with Vybrat jiný / Odebrat; nothing happens at zaměření level. IS's own state is shown verbatim; reIS does not invent what IS does after a refusal. | Dominik 2026-12-10 (rule 7) |
| 31 | **IS's own number, never recomputed (truthful registrace).** Every "chybí N" is IS's "chybí N" from the Studijní plán, less what is in the arch or waiting; every group is named as IS names it, with IS's minimum ("Povinně volitelné (min. 4 př.)"). Where IS gives no number reIS says nothing: no "chybí", no "Nic ti nechybí", no check on the path. A sport credit is promised only while the plan shows one still free. | Dominik 2026-12-10 |
| 31 | **No queue positions anywhere.** No bars, no "22. v pořadí", no "limit 40" on a subject within its limit. Within: name + "✓ v IS". Over: "Za limitem N" with Požádat o výjimku, or the žádost's status. | Dominik 2026-12-10 (rule 8) |
| 32 | **No credit target.** "zatím 28 kr. v semestru" is fine; "30/36" or "běžně 30 kr." are not. | Dominik 2026-12-10 (rule 9) |
| 33 | **A prerequisite the student is taking now is normal:** one calm grey line ("Splníš, až uděláš X (máš ho teď)"), never a warning. | Dominik 2026-12-10 (rule 10) |
| 34 | **Adding after the first wave stays first-class:** while a window is open a new pick is sent at once (`pickOpensAt` returns now), and the screens say "odejde hned". | Dominik 2026-12-10 (rule 11) |

## How it talks to IS

All on `/auth/student/registrace.pl`, `application/x-www-form-urlencoded`, through
`fetchWithAuth` (`src/api/client.ts`), so the same code works in the extension and the
app. Common fields: `lang=cz`, `_pzu=1`, `studium`, `predane_obdobi`.

| Need | Request |
| --- | --- |
| Windows (when each faculty opens and closes) | GET page: tables "Nyní je možné pracovat…" and "Termíny budoucích akcí › Registrace" |
| Arch | GET page: the table whose header has "Pořadí". Mandatory rows have no `_mazane_predmety` box. |
| What the student may register from the plan | POST `_zobraz_plan`: groups with "min. N př." / "min. N kr." and rows with a checkbox value `<id>:5`. Zaměření rows have no checkbox. registrace.pl prints no "chybí". **What is missing is the Studijní plán's own line for the same group** (studijni_povinnosti.pl, "NESPLNĚNA chybí 2 předměty" / "SPLNĚNA", already synced), matched by the subjects the two groups share (`isGroupStatus.ts`), less the group's subjects in the arch and waiting picks (`requirements.ts`). IS counts passed subjects only (EXA-UP placeholders included), so a registered one is subtracted once. No study plan, no matching group or a line reIS cannot read: the group is unknown and nothing is said about it. |
| Search | POST `_predm_vzorek=<text>`, `_predm_dohledat`, `_mezifakultni_zapis=1` |
| Add | POST `_predm_pridat=<id>` (repeatable), `_pridat_oznacene`. The plan sends `<id>:5`, search the bare id; IS accepts both. |
| Remove | POST `_mazane_predmety=<arch row id>`, `_odebrat_predmety` |

Reading the answer to an add, per subject:

- **In the arch** (row with that code and an insert time): done. Over the limit is still
  in the arch (orange, "za limitem"), not a failure.
- "…bude jej možné přidat od DD.MM.YYYY HH:MM." → **not yet**: retry.
- "Předmět je již přidaný." → **done** (IS keeps the first insert time, so retries are safe).
- Any other line `<font color=red><b>KÓD název: důvod</b></font>` → **refused**: no retry.
- 403 / no arch table → **signed out**: stop, hand over to the app's sign-in.
- Network error or timeout → retry within the 5 s.

Facts measured on 2026-12-08: an add takes 0.9–1.4 s, a plain round trip ~0.15 s, IS's
clock runs ~0.1 s behind the phone, and IS stamps the insert time when it processes the
request. Prerequisites did not block adding. IS inserts the plan's mandatory subjects on
its own before the opening (FJP and ST were in the arch on 5 December).

New parsers follow the Parser Rules in CLAUDE.md. Fixtures are built from the real
HTML with every person replaced by a made-up one.

## Screens (phase redesign, 2026-12-10)

The 2026-12-10 mockup (frames named below) supersedes v1's rows 1–4. One Registrace screen
with a stepper on top; its body follows the phase.

| Phase | When (`registrationPhase.ts`) | Frames |
| --- | --- | --- |
| **Výběr** | the default: nothing picked, a requirement still missing, or the student pressed Upravit výběr | P1a the path of groups (Povinné, Povinně volitelné, Pro celé studium, Sport, Navíc), P1b zaměření cards, P1c search, P1d sport, P1e the plan could not be read |
| **Čekání** | picks wait for an opening still ahead, and nothing is missing or the student pressed Hotovo; **always** in the last 15 minutes unless the student is editing | P2a the opening card (more than 15 min), P2b the ring (last 15 min, screen held) |
| **Odeslání** | the send is in flight, ran out of time, or IS refused a pick in this run; picks due now | P3a sending, P3b result with a numbered to-do list, P3c žádost sheet, P3d not sent |
| **V pořadí** | nothing waits and the arch holds the student's own subjects (or, for a compulsory-only plan, the window is open), with nothing missing | P4a waiting on a garant, P4b a žádost refused |
| Rozvrh | the January zápis: not covered, always grey, no date (registrace.pl gives none) | — |

V pořadí is read from the arch, not from the send's result: the result (`added`, `refused`)
lives in memory and is gone after a restart. The screen hold (decision 13) lives in the
shell, so it survives every change of phase.

- **Remove from the arch**: a confirm sheet (decision 8).
- Shipped in three PRs: the phase shell with Čekání (P2a, P2b), then Výběr (P1a–P1e and the
  iPad layout), then Odeslání and V pořadí (P3a–P4b). Until a phase is redesigned it shows
  v1's banner and lists under the stepper.

### Requirement shapes (mockup rows 5–6)

Přidat draws one card per group IS sets for the semester, plus one per whole-plan group,
whatever the programme. Sources: the reis-scraper export (ZS 2026/27, 90 plans) and the live
public catalogue for the cohorts registering now (ZS 2024/25 and 2025/26, 73 plans across PEF,
AF, ZF, LDF, FRRMS, ICV; raw HTML kept with the session's research). **The export is wrong
about whole-plan groups:** `parsePlan` in `reis-scraper/scripts/scrape-study-plans.ts` never
leaves the last semester when IS's "Skupiny předmětů pro celý plán" block starts, so every
whole-plan group is filed under the last semester (B-APS "min. 22 kr. in semester 6" is
15 kr. for the whole study in the live plan). Never read "this semester" from the export.

Requirement groups come from the student's **own plan page**, including a zaměření sub-plan:
on B-OI the semester-4 group is "min. 4 př." only on the ZBOI sub-plan (the main plan shows
"Zaměření: …" rows of 0 kr.); with two zaměření that is all four of their subjects, so Přidat
offers "Přidat zbývající N". The cards:

- **Compulsory only:** one line "v archu" and "Na N. semestr ti nic nechybí" (only when IS gives a number for every group); search for extras.
- **Minimum in subjects:** "chybí N"; **minimum in credits:** "chybí N kr." with a bar.
- **A large group** (B-AII 19 subjects, B-RER 40): a search inside the group and the first four.
  B-METS lists most subjects twice (Czech and "v AJ"): shown once, in the version that matches the student's reIS language.
- **A language that continues** (FRRMS "Světový jazyk 1/2", whole-plan "min. 1 př." each): the level that follows the winter one is tagged "navazuje".
- **Whole-plan groups** (decision 18): one card each, stacked (B-FLT 43 + 29 kr., N-PZE 10 + 10 + 6 kr.); a met one collapses to "nic nechybí".
- **Optional with no minimum** (N-SNBD): "nepovinné", never counted as missing.
- Recognised exchange subjects: one row "po výjezdu" (decision 19).
- An English programme (N-OIA) gets the whole screen in English (reIS's text).

Zaměření (PEF only in the catalogue) and specializace (B-EM, N-MAR) come only from the live
plan, never from the export. Mockup rows 5–7 show each shape.


## Notifications (phone and iPad)

Built on the existing model (CLAUDE.md, "Ask whether it notifies"): scheduled on the
device from the student's data, each also a Novinky row, grouped, never repeated.

| | When | Who | Text (cs) |
| --- | --- | --- | --- |
| a | 18:00 the day before the faculty opens | missing a required group and nothing picked | Registrace předmětů otevírá zítra · PEF ve 2:45. Vyber si předměty a nech reIS ve 2:45 otevřený, odešleme je sami. |
| b | 15 min before the opening | something in "Čeká na odeslání" | Registrace otevírá za 15 min · Otevři reIS, výběr odešleme sami. |
| c | the day before the window closes | a required group still unmet | Registrace předmětů končí zítra · Povinně volitelné: chybí ti N. |

15 minutes, not 10, because Android delivers inexactly. A tap opens Registrace.
The extension shows the same rows in its bell.

## Keeping the screen on

iOS suspends the WebView once the phone locks, and nothing is sent. While Registrace is
open and the opening is under 15 minutes away, the app keeps the screen on (iOS
`isIdleTimerDisabled`, Android `FLAG_KEEP_SCREEN_ON`) and releases it once every waiting pick has
been sent (a later faculty's window may open after the first send) or when the screen closes. A new native plugin next to the others in `native/`.

**As built (#859, on test):** `src/components/mobile/registration/useScreenHold.ts` holds the
screen through `src/mobile/screenAwake.ts`: the ScreenAwake plugin on the phone and iPad, the Web
Wake Lock in the dev webapp. On native there is no fallback; if the plugin fails, the banner asks
the student to keep the screen on. `screenHold.ts` latches: once a hold began it stays while any
pick still waits, so a later faculty's opening more than 15 minutes after the first send is
covered; it ends when nothing waits or Registrace closes. When the screen is not held, the banner
says "Nech displej zapnutý a reIS otevřený: zavřený nic nepošle, dokud ho znovu neotevřeš." (no
copy may say that sending first puts you at the top, see "Pořadí" below).

## Counting and privacy

One label in `FEATURE_SIGNALS` (`src/api/featureUsage.ts`) when a send goes out, per
`docs/feature-counters.md`, with its migration and the entry in
`privacy/disclosures.ts`. Nothing about which subjects is sent anywhere.

## Pieces (one PR each)

1. Shared: parsers (windows, arch, plan groups, search results, add answer), the API
   (`src/api/registration*.ts`, write actions in their own file like `examSwap.ts`), a
   store slice. Tests from anonymised real HTML.
2. Phone: Registrace + Přidat screens, the Předměty row, the sender
   (reusing the clock sync of `useAutoRegistration.ts`), removal, the counter.
3. Phone: notifications a–c and their Novinky rows.
4. Native: keep the screen on.
5. Extension: the same two screens in the desktop tree, the bell rows.

## Still unseen (check when possible, not blockers)

- A successful PEF add after the opening, and the PEF rank rule (two mandatory subjects
  inserted in the same second have different ranks).
- What "poukázky 100" means and when they are spent.
- More refusal wordings than "not open yet" and "already added".
- Whether every faculty's page looks the same (two studies, FRRMS, AF).
- **A specializace sub-plan in a registrace.pl answer.** The only sub-plan seen there is a
  zaměření ("Studijní plán: ZBOI Zaměření pro Otevřenou informatiku, prezenční"). reIS
  shows "Tvá specializace" only when the sub-plan's title says "specializace"; any other
  title gets no strip, and a specializace sub-plan never opens the zaměření chooser.
- **A plan comment with a rule, on a student's own page.** The comment block was seen on a
  real studijni_povinnosti.pl (B-OI: goals and profile, no rule); a rule under "Povinně
  volitelné předměty:" was seen only on N-DESG's catalogue page.
- **A whole-plan group with nothing offered this semester.** registrace.pl lists a whole-plan
  group only when a subject of it is offered now; one with nothing on offer is invisible,
  even in the last semester, and the Studijní plán's pool has no add ids to offer instead.

## Claude's calls (from the builder check; reversible, Dominik may veto)

1. **The opening time belongs to the subject, not the student.** IS opens by the
   subject's catalog faculty (CSA on 7 December 00:00, PEF on 9 December 2:45), and the
   refusal names it ("Předmět je z katalogu PEF a bude jej možné přidat od …"). Each pick
   fires at its own faculty's window from the page's window tables. A pick whose window
   is already open is sent at once. The banner counts down to the next upcoming one.
2. **Still missing after 5 s** (still "not yet", or the network failed): the pick stays in
   "Čeká na odeslání" and the screen shows the "nothing sent" state (3d): Zkusit znovu
   plus Dokončit v IS. No automatic retries after that, except the send-on-open rule
   (decision 5).
3. **One POST carries every pick due at that second.** Tested on 2026-12-08: a mixed add
   returns the arch plus a refusal per subject, and the rest are added. Retries resend
   only the picks not yet in the arch. No ordering or priority within a send, except a sport credit (`KRED`/`KRED2`): it waits out of the batch until its sport is in the arch, then goes in the next POST (decision 22).
4. **Background reads:** at most one GET of `registrace.pl` a day in sync, to learn the
   windows (it carries the row on Předměty and notifications a–c). The plan POST
   (`_zobraz_plan`) runs only while Registrace or Přidat is open. Notifications a and c
   use the study plan reIS already syncs ("chybí N" per group). Nothing new runs when
   no window is announced.
5. **Two studies:** Registrace follows the study the app already has selected, like the
   other screens (`studium` comes from there).
6. **Picks live on the device that made them.** There is no server, by design. In the
   extension one sender runs per browser (a lock across tabs). Duplicates across devices
   are harmless ("Předmět je již přidaný." keeps the first insert time).

7. **Reading again a minute before.** The sender reads `registrace.pl` 60 s before the
   opening, so the send carries a fresh `predane_obdobi` and IS's clock.
8. **IS's clock from the Date header**, used only when the phone is off by more than
   1.5 s (the header has 1 s resolution). The Capacitor transport passes the header
   through.
9. **A subject whose faculty reIS cannot tell** fires at the earliest upcoming window;
   IS's own "bude jej možné přidat od …" then reschedules it to the right second.
10. **A subject IS neither added nor named** counts as "not yet" and is retried within
    the 5 s.
11. **Starting reIS after an opening** sends the overdue picks at once, the same rule as
    opening Registrace (decision 5).
12. **MENDELU only** for now: a `registration` school feature in
    `src/utils/schoolProfiles.ts`, so the other UIS schools never read `registrace.pl`.
13. **A try in flight counts until it answers**: the 5 s stops new tries only; a request that
    never answers is given up 30 s after it. The screen says "Odesílám" meanwhile.
14. **The login is checked at T−15 min and T−60 s** (a GET of `registrace.pl`); expired, the
    screen says "Přihlas se znovu, jinak ve 2:45 nic neodejde".
15. **Whole-plan groups come from registrace.pl**, which lists each one with a subject on offer
    this semester; the Studijní plán's pool only says what is done (its rows have no add ids).
    Each pool group counts for one registrace group only.
16. **Stacked whole-plan groups are numbered** "Pro celé studium · skupina 1, 2" in IS's order.
17. **Chip colours:** amber for this semester's group still missing something, red only for a
    whole-plan group due in the last semester, grey before that; green with a check when met
    ("v pořádku" when the student's own pick meets it). Colour on the dot, never the words.
18. **A group met without the student's picks collapses** (with its bar full) behind "Ukázat
    předměty"; a credit group shows "Hotovo N z M kr., vybráno K kr." under its bar.
19. **The "IS:" rule goes in the semester's first elective card** (above all cards when there
    is none), every paragraph under the comment's "Povinně volitelné…" heading, verbatim.
    The English plan borrows the Czech comment.
20. **Not in this step:** the in-card search of a large group (5c), the continuing language
    (6a) and the "v AJ" row tags (7d): each needs data reIS does not have yet.
21. **Výběr → Čekání** (2026-12-10): picks waiting for an opening ahead move to Čekání by
    themselves once nothing is missing; with something missing only when the student presses
    Hotovo (rule 5). Upravit výběr goes back to Výběr even with nothing missing. Both are
    memory only (`registration.choice`): after a restart the phase is derived again.
22. **The last 15 minutes always show Čekání** (P2b), whatever was picked or pressed, so a
    student who opens reIS at T−10 is not left on Výběr; the one exception is Upravit výběr
    pressed in that time.
23. **After a send with a requirement still missing** the screen goes back to Výběr (the path
    shows what is missing and anything added goes out at once), not to V pořadí. A finished
    send clears the student's Hotovo, so the next opening is judged afresh. One exception:
    when IS refused a pick, the screen stays on Odeslání, whose result (P3b) lists the
    refusal together with what is still missing. A pick whose window closed unsent is not
    "due": it waits on Výběr to be removed, never on Odeslání.
24. **Rozvrh has no date:** registrace.pl lists no zápis date, so the step is only "Rozvrh".
25. **The locked-phone line** reads "Odemčený telefon, reIS na obrazovce." on the opening card
    (P2a). The last 15 minutes (P2b) say it once: "Jen nech reIS otevřený." and the screen chip,
    green "Displej zůstane zapnutý" only while the screen really is held, otherwise "Nech
    displej zapnutý" (Dominik 2026-12-10: no repeating the same instruction).

26. *Withdrawn 2026-12-10 (decision 31): reIS counts no zaměření; the group shows IS's "chybí N" in subjects.* ~~**The zaměření group counts in zaměření** (P1a, P1b): "Zaměření 1 ze 2", "Chybí 1
    zaměření". The minimum is the plan's `zameraniMinimum` (else 2). A zaměření counts when it
    is chosen and every subject it has this semester is in IS, passed or picked; Zahraniční
    mobilita counts with nothing registered (`zameraniCards.ts`). The choice is stored in the
    store (`zameraniPicks`), so Studijní plán and Registrace see one copy.~~ The choice is still
    stored there.
27. **Ticking one subject of a zaměření not chosen does not choose it:** the subject is
    picked as any other; only a tap on the card chooses it (and since 2026-12-10 adds nothing).
28. **Search never blocks a pick:** a hit that belongs to one of the plan's groups keeps its
    Přidat, with "ze skupiny Povinně volitelné" in its grey line. "Jiné fakulty" are folded
    under the student's own faculty when it has hits, and open when it has none.
29. **Path nodes:** a check when IS says the group is met or a subject taken now covers it, a
    ring "have/min" while missing, a dashed plus for Navíc, for a Sport with nothing in it and
    for a group IS gives no number for (never a check). The sport
    credit (KRED) is "+1 kr." on its sport, not a row of its own.
30. **Výběr's bar:** what is missing ("Ještě chybí: Povinně volitelné (min. 4 př.) · 1 předmět") with a primary button that opens
    the first missing group ("Vybrat zaměření", else "Doplnit"), and Hotovo while picks wait
    for an opening (rule 5). With both buttons the text sits above them.
31. **iPad:** two columns, the path (5/12) and the chosen group's screen (7/12), the first
    missing group by default; Sport still opens its own screen.
32. **A zaměření card's line** is "N předměty v tomto semestru · X kr." for every card; a
    passed subject says "splněno" on its row (the mockup's per-card sentence, "Ekonomii máš
    splněnou · přidáme jen Právo IS", is left out: one pattern reads faster).
33. **P1e** has the "Přidat jiný předmět" button, like every Výběr screen (*since bug 6: no field of
    its own*), and lists
    "Tvůj výběr": a waiting pick has its ×, a subject in IS its × through the removal confirm,
    a compulsory one none. The bar says how many go out and when.
34. **Group screens** keep their subjects' Přidat/Odebrat and "Přidat zbývající N"; their
    header is the group ("Povinně volitelné", "4. semestr · podle IS") and their bar what the
    group still misses and what is picked in it.
35. **Sport (P1d)** gets the stepper, "Chceš sport?" with when a pick goes out (CSA's own
    window), and "Přidat jiný předmět"; its rules, picks and places are unchanged.

36. **Upravit výběr works after the opening too** (rule 11): from V pořadí it reopens Výběr,
    and whatever is added goes out at once. Hotovo ends that edit. After the opening, Hotovo
    with something still missing goes to V pořadí, which lists the missing group as a to-do
    (rule 5).
37. **P3a's line is generic:** "Posíláme tvůj výběr do IS." on the first attempt, "IS ještě
    nevzal všechno. Zkoušíme znovu sami." after it. The mockup's "U dvou IS hlásí, že ještě
    neotevřel" would need the scheduler to report why each try failed, and it is not widened
    for one sentence. A row says "v IS" as soon as IS takes that subject in this send.
38. **P3b is about this send only.** Its donut counts what got in plus what IS refused. The
    to-dos are numbered in this order:
    1. subjects over the limit (Požádat o výjimku);
    2. refusals, with IS's reason verbatim, "Nepovinný, nic ti kvůli němu nechybí" or
       "Bez něj ti chybí: …", and the buttons Vybrat jiný (opens that subject's group) and
       Zahodit;
    3. groups still missing (Doplnit, or Vybrat zaměření).

    "Odesláno ve 2:45:01" is when the send finished, on IS's clock. It is kept in memory only.
39. **Rule 8 in the copy:** the over-limit line and the removal confirm no longer name a place
    in the queue. `registrationShowsNoQueuePlace.test.ts` fails on any registration string that
    takes `{rank}`.
40. **V pořadí's top card** names the one thing left, in this order: a refused žádost, then a
    subject over the limit, then a žádost waiting for the garant. The title is "Jsi v pořadí"
    when nothing needs the student, otherwise "N věci k dořešení". Rows needing the student
    come first.
41. **A refused žádost gets Vybrat jiný** (opens that subject's group) and Odebrat; *since
    2026-12-10 (decision 8) every other row says Odebrat too*, through the removal confirm.
42. **The sport credit** shows as "+1 kr." on a sport that is in IS, not as a row of its own.
    The Rozvrh card names no month.
43. **P3c:** the title is the action, with the subject's name under it. The box gives the limit
    from IS's arch row. The body keeps the existing text ("Žádost dostane garant (…) e-mailem").
44. **P3d's bar:** "2 předměty čekají", "nebo dokonči v IS" and Zkusit znovu. The screen
    explains, the bar acts.
45. **IS's "chybí" is read from the Studijní plán** (truthful registrace, 2026-12-10):
    registrace.pl prints none, and the Studijní plán line is IS's own verdict, so it beats any
    count reIS could make. The plan syncs every 24 h; registrace does not fetch it again on open.
46. **Unknown means silent:** a group IS gives no number for has no chip, no "chybí", no check,
    and keeps the bar from saying "nic nechybí"; the bar then says how many subjects are in IS.
47. **Odebrat is offered where IS gives a removal box** (the arch row's `_mazane_predmety`),
    not where the row is "povinný": IS decides. A povinný repeat (EBC-AOS) is listed in Navíc
    with its Odebrat.
48. **"Přidat zbývající N"** stays on a chosen zaměření card with more than one subject left:
    it is an explicit Přidat, one tap for all.
49. **The sport credit moves with the student's own picks:** removing the sport it rides with
    hands it to the next sport the student picked (the credit was their choice, not reIS's);
    it never attaches to a sport in IS on its own.
50. **A refused subject's group is described only from IS's number:** "Bez něj ti chybí: …"
    when IS says the group still lacks it, "Nepovinný, nic ti kvůli němu nechybí" only when
    IS says the group is met, otherwise nothing.
51. **A pick belongs to its period** (IS's "LS 2026/2027" of its faculty's window): a read
    whose windows list none of that period drops it, so a pick left over from one semester is
    never sent in the next. Picks saved before this carry no period and stay.

## Left to the builder

Component and file names, the store shape, how the sender is scheduled inside the app,
and how plan groups are matched to zaměření.

## Pořadí is not insert time (first live send, 9 Dec 2026)

reIS sent EBC-AOS, EBC-WAF and EBC-WGD in the first second (Vloženo 09.12.2026 02:45:01),
and IS ranked Dominik last in all three queues (199/199, 32/32, 32/32). So IS's Pořadí is
not the insert time alone. No copy says or implies "first = top of the queue". It may say
that a closed reIS sends nothing, and that removing a row loses its place. It must not say
that adding again puts you at the end.

EBC-WAF came back "Nesplněn": its prerequisite (Vývoj webových aplikací) is being taken
this semester. That is normal, so the row is not red. It gets one grey line, "Splníš, až
uděláš X (máš ho teď).", when every IS reason names a subject the Studijní plán shows as
enrolled and not yet passed (`prereqInProgress`). Otherwise IS's reason stays red. Přidat
gives no warning before the pick: the plan view carries no prerequisites, and Dominik does
not want a warning that scares students off a normal pick.
