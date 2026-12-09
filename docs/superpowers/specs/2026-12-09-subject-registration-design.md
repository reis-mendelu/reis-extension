# Subject registration (Registrace předmětů) – design

Date: 2026-12-09. Agreed with Dominik on 2026-12-08 and 2026-12-09.
Mockup of every state: https://claude.ai/artifact/PXi7EUYXNahG6YvdHvAafY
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
- A separate screen for each step. The student has two screens in total.
- Anything sent anywhere but IS. No server takes part in sending.

## Decisions

| # | Decision | Source |
| --- | --- | --- |
| 1 | A new standalone feature, reached from a row on Předměty that exists only while a registration window is open or announced. Not part of StudyPlanPage. | Dominik 2026-12-08 |
| 2 | **One Registrace screen** in every state: a status banner on top, then **"Na N. semestr potřebuješ"** (one line per requirement group from IS, with "chybí N" counting the waiting picks; each line opens Přidat at that group), then "Čeká na odeslání", then "Zaregistrované" (IS's arch; students do not say "arch", and "zapsané" would collide with the January zápis), then one bottom bar with what is still missing and **Přidat**. Results are row states on this screen, not screens of their own. | Dominik 2026-12-09 ("make it dead simple"; "requirements are the input I care about the most") |
| 3 | **One Přidat screen, ordered by requirement:** search on top, then the groups IS sets for the semester being registered (Povinné, Povinně volitelné, Pro celé studium), each with "chybí N". Later semesters are folded below. Done returns to Registrace. | Dominik 2026-12-09 |
| 4 | **No Naplánovat button.** Anything in "Čeká na odeslání" is scheduled. | Dominik 2026-12-09 ("I love this") |
| 5 | Sends only while reIS is open. If reIS was closed at the opening, it sends as soon as Registrace is opened, without asking. | Dominik 2026-12-08; simplification 2026-12-09 |
| 6 | Retry: fire at the opening second on **IS's clock**, read from the `Date` header of the `registrace.pl` GET through the same transport as the send (call 8; `serverTime.ts` asks with a bare `HEAD`, which the Capacitor transport does not carry). If that probe fails the screen says the time is the phone's; a new try every 0.4 s, at most 3 in flight, stop after **5 s**. | Dominik 2026-12-08 ("max 5 seconds") |
| 7 | Partial success is the normal case: each subject shows its own result. A refused subject shows IS's reason and a link to the IS page. | Dominik 2026-12-08 |
| 8 | Removal is a visible text button "Odebrat" on every row that can be removed (waiting or in the arch). Removing from the arch asks first (the place in the queue is lost); removing a waiting pick does not. Mandatory rows show a lock. | Dominik 2026-12-08 |
| 9 | **Zaměření:** Povinně volitelné shows only the subjects of the student's own zaměření for that semester, tagged with the zaměření. The choice is the one Studijní plán already stores (`useZameraniPicks`, IndexedDB `subjects_zamerani_picks`; IS does not record it), so a pick in one place holds in both. A student with fewer picks than the minimum chooses first, inside the group: each zaměření with IS's description, its subjects across semesters and their failure rates. Other programmes show IS's groups; a credit minimum is shown in credits. A whole-plan group notes a subject the student is enrolled in now ("když ho uděláš, je splněno"). | Dominik 2026-12-08, 2026-12-09 |
| 10 | No reassurance lines ("jsi přihlášený v IS"). A signed-out student gets the app's existing sign-in handling. | Dominik 2026-12-08 |
| 11 | Both trees: phone/iPad first, then the extension. | Dominik 2026-12-09 |
| 12 | Notifications a, b, c (below), phone and iPad only, each also a Novinky row. | Dominik 2026-12-09 |
| 13 | During the last 15 minutes before opening, with Registrace open, the screen stays on (small native plugin). | Dominik 2026-12-09 |
| 14 | All MENDELU faculties, since everything comes from the student's own page. Tested on PEF and CSA only. | Dominik 2026-12-09 |
| 15 | Talk to IS in Czech only (`lang=cz`): `lang=en` changes both the messages and the arch headers. Known IS messages get reIS's own Czech and English text; an unknown refusal is shown word for word in Czech, marked "IS:". | Dominik 2026-12-09 |
| 16 | One install-level feature counter when a send goes out, with its disclosure. | Dominik 2026-12-09 |
| 17 | **Words on screen:** the arch is "Zaregistrované" ("Registered" in English); a rank shows as "22. v pořadí", plus "· limit 40" where IS sets one, never "22/40" or "z 52"; every "chybí" names its unit ("chybí 2 předměty", "chybí 3 kr."); the bottom bar shows the semester's credits so far. Hotovo is an outline button while a requirement is still missing. | Claude's call 2026-12-09, from three persona walks (all three misread "v archu" and "X. z Y") |
| 18 | **Pro celé studium** ("Skupiny předmětů pro celý plán") counts what the student has already passed and is enrolled in (`SubjectStatus.isFulfilled` / `isEnrolled` in the student's own plan) against the group's minimum. Normally it reads "do konce studia, ne nutně teď" in grey. **In the plan's last semester it is due now:** "To je tento semestr, takže teď", red when something is missing. A current subject that will fill it shows "nic nepřidávej". | Claude's call 2026-12-09, from the live catalogue (B-APS, B-RER, B-FLT, N-OI, N-DESG) |
| 19 | Recognised exchange subjects (`EXA-UP*`, `Uznaný předmět …`) are shown as one row "po výjezdu", without IS's 999 kr. placeholder: Zahraniční mobilita is a real choice. | Dominik 2026-12-09 |
| 20 | A **specializace** comes from IS (shown "podle IS", no Změnit) and its groups join the semester's; a **zaměření** is the reIS pick (decision 9). A rule IS states only in the plan's comment (N-DESG: "aspoň 1 předmět v AJ") is shown as IS's own text, marked "IS:"; reIS does not check it. | Claude's call 2026-12-09 |
| 21 | **Sport** is one more card inside Přidat (decision 3 still holds: it opens a list within Přidat, not a second top-level screen): the 37 subjects IS lists under the faculty "Centrum sportovních aktivit" (catalogue, Předměty dle pracovišť, `fakulta=43980932`), grouped by **where they take place**. The place, what to bring and the description live only on csa.mendelu.cz, so reIS keeps a hand-made table code → place and CSA page, and links CSA's page for the rest. Rules shown: Bc. 3 sports free, NMgr. 2, **for the whole study**; each further one 540 Kč a semester; Posilovna always 1 200 Kč; an unpaid fee blocks the state exams; the hour is chosen at zápis, not now. | Dominik 2026-12-09 ("per the whole study"); rules from csa.mendelu.cz 26228, 26229, 26311, 26317 |
| 22 | **The credit rides with the sport.** The first sport picked in a semester that can carry the credit (any but Posilovna) adds Sport – kredit (KRED) with it, or Sport – Kredit 2 (KRED2) once KRED is done; one row "1 kr. s kreditem" with one line naming the credit subject and a "Bez kreditu" link. A Posilovna picked first leaves the credit for the next eligible sport. Other sports that semester read "0 kr."; after both credits, every sport reads "0 kr.". Posilovna never carries the credit. At most 2 credits per study, one per semester. The sport is sent before its credit, in its own POST, and the credit only once the sport is in the arch (IS requires a sport registered at the same time); this is the one exception to call 3. | Dominik 2026-12-09 ("let's go with that", mockup row 8) |
| 23 | A sport that can carry the credit (not Posilovna) registered **without** it while one is still available (for example straight in IS) shows a warning in Registrace with "Přidat kredit": without it the student gets 0 kr. for the sport. | Dominik 2026-12-09 (mockup 8d) |

## How it talks to IS

All on `/auth/student/registrace.pl`, `application/x-www-form-urlencoded`, through
`fetchWithAuth` (`src/api/client.ts`), so the same code works in the extension and the
app. Common fields: `lang=cz`, `_pzu=1`, `studium`, `predane_obdobi`.

| Need | Request |
| --- | --- |
| Windows (when each faculty opens and closes) | GET page: tables "Nyní je možné pracovat…" and "Termíny budoucích akcí › Registrace" |
| Arch | GET page: the table whose header has "Pořadí". Mandatory rows have no `_mazane_predmety` box. |
| What the student may register from the plan | POST `_zobraz_plan`: groups with "min. N př." / "min. N kr." and rows with a checkbox value `<id>:5`. Zaměření rows have no checkbox. IS prints no "chybí": reIS computes it from the group minimum, the arch and the waiting picks (`src/services/registration/requirements.ts`). |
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

## Screens

See the mockup, rows 1–5. In short:

- **Registrace** (`1b`–`1d`, `3a`–`3d`): banner (opening time / countdown / sending /
  result), "Čeká na odeslání" (or "Nepřidáno" after a refusal), "Zaregistrované" with rank and
  limit, with the requirements card above them and a bottom bar (what is missing + Přidat).
- **Přidat** (`2a`–`2c`, `5b`): search on top; then one card per requirement group
  with "chybí N"; the zaměření chooser inside Povinně volitelné until enough are picked
  (`2a`); later semesters folded. A picked row is tinted and its button reads "Odebrat".
- **Remove from the arch** (`4a`): a confirm sheet.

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

- **Compulsory only:** one line "v archu" and "Na N. semestr ti nic nechybí"; search for extras.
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
