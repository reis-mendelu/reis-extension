# Anonymisation of the IS ČZU dump (2026-10-26)

> **In this repository: 22 of the 47 files.** Only the pages the sync requests are committed (the
> replay snapshot's `served` list; see `../README.md`). The rest of this record describes all 47 as
> anonymised, including pages that are not here (`kontrola`, the portal, the people search, the
> teacher profile and others), so their rows below have no file beside them.

These 47 files are the 47 files of one student's `is-dump-is_czu_cz-2026-10-26-19-05.zip`
(saved by `is-dump.mjs` from their own account, with their consent), with every personal value
replaced. Each file has the same name as in the dump. Markup, tables, attribute names,
class and id names, column order and URL shapes are untouched: only values were swapped.
Real values are not listed here or anywhere else; the real-to-fake mapping was kept only in a
temporary folder and deleted together with the unzipped dump.

## What was replaced

| Category | How |
| --- | --- |
| The student's identity | Name (header "Přihlášen:"/"Logged in:", page bodies, attributes, the people-search term, percent-encoded and unaccented forms) → one made-up name; login → a made-up login of the same shape; person id → a fake 6-digit id everywhere it appears (URLs, "Identifikační číslo", a JS `user:` value, `rozvrh_student=`). |
| Kontrola údajů (`kontrola.cz.html`) | Birth date, birthplace and district, nationality, phone (both rows), private e-mail, website, social handle, secondary school with its IZO, data box id, permanent and postal address, bank account, prior study at another university (faculty, programme code, dates), and the photo (now a plain grey 160×192 JPEG). Rodné číslo and ID-card number were already zeros in the dump and stay zeros. |
| Studium pages | Card number, person and study ids, the prior-study row (same fake values as on kontrola). |
| eduroam (`eduroam_certifikat.cz.html`) | The login. |
| Teachers and staff | Every name (full with titles kept, initial + surname in tables and `title`/`aria-label` tooltips, the timetable JSON `fullName`/`shortName`, folder admins, the syllabus garant and "last changed by", the study-office contact, the signature of a portal notice) → made-up Czech names, one per person, consistent across all files, so `J. X` always matches `Ing. Jan X, Ph.D.`. Their ids (`clovek.pl`/`foto.pl` `id=`, JSON `id`, `add_guy`, `export_osoby`, "Identifikační číslo") → fake ids of the same length. Staff e-mails (both `@` and `[at]` forms) → `example.org`; staff phones → fake numbers. |
| Classmates and people search | Already placeholdered by the dump script as `Student 9000xx`; no names, e-mails or ids were left in rows, links or attributes. The search term (a teacher's surname) was replaced in the input value, `zpet=` links and the base64 back link. |
| Syllabus literature | Author names of the cited books → made-up names (titles, publishers and ISBNs kept). |
| Study ids | `studium=`, `obdobi=`/`poc_obdobi=`, `predmet=`/`predmet_e=`, `skupina=`, per-subject and faculty folder ids (`slozka.pl`/`strom_od.pl` `id=`), the matching hidden inputs and `<option>` values, the JSON `studyId`/`courseId`/`periodId`, and attendance cell ids (`skupina_akce`) → fake numbers with the same digit count, one mapping for all files, so every page still links to itself and to the others. No `termin=` ids were present (no exam terms in the dump). |
| Base64 help/back links | Every `back=` value was decoded, run through the same replacements and re-encoded. |
| Grades (`grades_pruchod_studiem.*`, `study_plan.*`, `study_stats_stat_info.cz.html`) | Grades of 9 of the 10 graded exam subjects changed, all within 1–3 (so every result stays successful and the success icons and counts stay valid); credits unchanged; every exam and credit (zápočet) date moved by a few days, consistently between the e-index, its tooltips and the study plan's "SPLNĚNO (…)"/"FULFILLED (…)", in all three date formats; all period, year and whole-study averages recomputed with IS's own formula (checked to reproduce the original figures before perturbing). |
| Session-ish values | No `serializace=`, `klic=` or `UISAuth` value was present. A Google redirect `usg`/`ust` pair inside a portal notice was replaced with same-length dummies. (`sessions.pl` is only a menu link.) |
| Analytics ids (added 2026-12-01, in the 22 committed pages) | ČZU's pages carry Google tags whose `user_id` was one UUID per account, identical on all 20 pages that have the tag: replaced everywhere with `00000000-0000-4000-8000-000000000000`. The per-request `transaction_id` (9 digits, one per page) → `900000001`…`900000020`. The tag and property ids (`G-…`, `AW-…`) are ČZU's own and identify no student, so they stay. A search for any other UUID, long hex or 32+ character token found only base64 `back=` links (decoded: remapped study ids and paths). |
| `index.json` | Titles and paths went through the same replacements; keys and page order unchanged; `bytes` left at the original server response sizes. |

### Left unchanged on purpose

Icon ids (`userunid`, `unid`), organisation-unit checkboxes (`subjekt`), faculty ids, menu ids
(`_m`), single-digit structural folder/bulletin ids (`strom_od.pl?id=6`, bulletin folders 2–7),
room ids, timetable lesson ids, notice ids (`jiz_nezobrazovat_zasadku`), the programme and plan
ids, the catalog's `obdobi_fak` checkbox values, teaching-week and timetable dates, the name-day
name in the header, and generic fields that identify nobody (gender, marital status, maturita
year, enrolment date, "Změněno" and confirmation dates). Folder ids 181/190 named in
`audit-2026-10-26.md` are remapped in these fixtures.

## Replacement counts per file

| File | Replacements by category |
| --- | --- |
| `bulletin_index.cz.html` | person name 1 |
| `bulletin_vyveska.cz.html` | person name 1 |
| `catalog_plany.cz.html` | person id 1, person name 1 |
| `classmates_group_spoluzaci.cz.html` | base64 link 1, group id 55, period id 64, person name 1, person name (initial) 1, study id 65, subject id 55 |
| `classmates_listing_spoluzaci.cz.html` | base64 link 1, group id 15, period id 34, person name 1, person name (initial) 5, study id 32, subject id 25 |
| `cvicne_testy_osnovy.cz.html` | period id 2, person name 1, study id 2 |
| `cvicne_testy_osnovy.en.html` | period id 2, person name 1, study id 2 |
| `documents_tree.cz.html` | person name 1 |
| `documents_tree.en.html` | person name 1 |
| `eduroam_certifikat.cz.html` | login 1, person name 1 |
| `exams_terminy_seznam.cz.html` | base64 link 1, period id 17, person id 1, person name 1, study id 19, subject id 5 |
| `exams_terminy_seznam.en.html` | base64 link 1, period id 17, person id 1, person name 1, study id 19, subject id 5 |
| `grades_pruchod_studiem.cz.html` | average 11, base64 link 1, exam/credit date 46, grade 10, period id 33, person id 17, person name 1, person name (initial) 46, study id 33, subject id 35 |
| `grades_pruchod_studiem.en.html` | average 11, base64 link 1, exam/credit date 46, grade 10, period id 33, person id 17, person name 1, person name (initial) 46, study id 33, subject id 35 |
| `index.json` | folder id 2, group id 1, period id 12, person id 1, person name 1, study id 25, subject id 5 |
| `kontrola.cz.html` | address 2, bank account 1, birth date 1, birthplace 2, data box id 1, email 1, nationality 1, person id 1, person name 2, phone 2, photo 1, prior study 4, secondary school 1, social handle 1, study id 1, website 1 |
| `login_page.cz.html` | none needed |
| `moje_studium.cz.html` | base64 link 1, period id 31, person id 2, person name 2, study id 32 |
| `moje_studium.en.html` | base64 link 1, period id 31, person id 2, person name 2, study id 32 |
| `odevzdavarny.cz.html` | base64 link 1, period id 14, person name 1, study id 12 |
| `odevzdavarny.en.html` | base64 link 1, period id 14, person name 1, study id 12 |
| `portal.cz.html` | email 2, folder id 1, person name 2, redirect token 4 |
| `portal.en.html` | email 2, folder id 1, person name 2, redirect token 4 |
| `search_catalog_index.cz.html` | base64 link 1, period id 4, person id 1, person name 1 |
| `search_people_lide.cz.html` | base64 link 1, person name 1, person name (surname) 13 |
| `search_subjects_hledani.cz.html` | person name 1, subject id 20 |
| `studium.cz.html` | base64 link 1, card number 1, period id 12, person id 1, person name 1, prior study 4, study id 13 |
| `studium.default.cz.html` | base64 link 1, card number 1, period id 12, person id 1, person name 1, prior study 4, study id 13 |
| `studium.en.html` | base64 link 1, card number 1, period id 12, person id 1, person name 1, prior study 4, study id 13 |
| `study_comparison_percentil.cz.html` | base64 link 1, period id 21, person name 1, study id 19 |
| `study_documents_tisk.cz.html` | base64 link 1, period id 12, person name 1, study id 28 |
| `study_plan.cz.html` | base64 link 1, exam/credit date 18, period id 13, person id 1, person name 1, study id 12, subject id 358 |
| `study_plan.en.html` | base64 link 1, exam/credit date 18, period id 13, person id 1, person name 1, study id 12, subject id 358 |
| `study_requests_zadost.cz.html` | base64 link 1, person name 1, study id 5 |
| `study_stats_stat_info.cz.html` | average 11, base64 link 1, period id 19, person id 1, person name 1, study id 19 |
| `subject_folder_slozka.cz.html` | base64 link 1, folder id 11, person id 5, person name 6 |
| `subject_notebook_zaznamnik.cz.html` | base64 link 1, period id 12, person name 1, study id 13, subject id 3 |
| `subject_subfolder_slozka.cz.html` | base64 link 1, folder id 7, person id 3, person name 4 |
| `subject_tests_zaznamnik.cz.html` | base64 link 1, period id 12, person name 1, study id 13, subject id 3 |
| `subjects_list.cz.html` | base64 link 1, folder id 5, group id 48, period id 22, person name 1, study id 20, subject id 14 |
| `subjects_list.en.html` | base64 link 1, folder id 5, group id 48, period id 22, person name 1, study id 20, subject id 14 |
| `syllabus.cz.html` | base64 link 1, literature author 7, person id 3, person name 3, subject id 9 |
| `syllabus.en.html` | base64 link 1, literature author 7, person id 3, person name 3, subject id 9 |
| `teacher_profile_clovek.cz.html` | base64 link 1, email 4, person id 11, person name 4, phone 2 |
| `teaching_weeks.cz.html` | base64 link 1, period id 11, person name 1, study id 13 |
| `timetable.cz.json` | period id 39, person id 39, person name 39, person name (initial) 39, study id 39, subject id 39 |
| `timetable.en.json` | period id 39, person id 39, person name 39, person name (initial) 39, study id 39, subject id 39 |

**Totals:** address 2, average 33, bank account 1, base64 link 31, birth date 1, birthplace 2, card number 3, data box id 1, email 9, exam/credit date 128, folder id 32, grade 20, group id 167, literature author 14, login 1, nationality 1, period id 579, person id 153, person name 142, person name (initial) 176, person name (surname) 13, phone 4, photo 1, prior study 16, redirect token 8, secondary school 1, social handle 1, study id 610, subject id 1031, website 1


## Verification

1. **No real value left.** A list of 106 sensitive strings found in the raw files (all name
   variants and reversed forms, the login, e-mails, website, handle, address parts, birth date in
   five formats, bank account, data box, card number, school and IZO, prior-study values,
   literature authors, redirect token) plus 33 surname stems (for Czech declension) was searched in
   every fixture case-insensitively and without diacritics, after HTML-unescaping and
   percent-decoding, and in every decoded base64 blob: **0 hits**. All 241 mapped long ids as bare
   tokens, the period and folder ids in their contexts, and the phone numbers as digit runs:
   **0 hits**. The original photo bytes: **0 hits**. The original exam dates in the grades and plan
   pages: **0 left**.
2. **Structure unchanged.** For every file the counts of `<table`, `<tr`, `<td` and `<a ` and the
   number of CRLF line endings equal the raw file's. The three JSON files parse and keep exactly the
   same set of key paths and array lengths.

| File | `<table` raw / fixture | `<tr` | `<td` | `<a ` | Equal | JSON |
| --- | --- | --- | --- | --- | --- | --- |
| `bulletin_index.cz.html` | 2 / 2 | 3 / 3 | 11 / 11 | 31 / 31 | yes | – |
| `bulletin_vyveska.cz.html` | 4 / 4 | 5 / 5 | 13 / 13 | 27 / 27 | yes | – |
| `catalog_plany.cz.html` | 0 / 0 | 0 / 0 | 0 / 0 | 26 / 26 | yes | – |
| `classmates_group_spoluzaci.cz.html` | 5 / 5 | 46 / 46 | 189 / 189 | 119 / 119 | yes | – |
| `classmates_listing_spoluzaci.cz.html` | 2 / 2 | 8 / 8 | 46 / 46 | 54 / 54 | yes | – |
| `cvicne_testy_osnovy.cz.html` | 0 / 0 | 0 / 0 | 0 / 0 | 19 / 19 | yes | – |
| `cvicne_testy_osnovy.en.html` | 0 / 0 | 0 / 0 | 0 / 0 | 19 / 19 | yes | – |
| `documents_tree.cz.html` | 0 / 0 | 0 / 0 | 0 / 0 | 20 / 20 | yes | – |
| `documents_tree.en.html` | 0 / 0 | 0 / 0 | 0 / 0 | 20 / 20 | yes | – |
| `eduroam_certifikat.cz.html` | 0 / 0 | 0 / 0 | 0 / 0 | 19 / 19 | yes | – |
| `exams_terminy_seznam.cz.html` | 8 / 8 | 14 / 14 | 27 / 27 | 37 / 37 | yes | – |
| `exams_terminy_seznam.en.html` | 8 / 8 | 14 / 14 | 27 / 27 | 37 / 37 | yes | – |
| `grades_pruchod_studiem.cz.html` | 12 / 12 | 78 / 78 | 353 / 353 | 90 / 90 | yes | – |
| `grades_pruchod_studiem.en.html` | 12 / 12 | 78 / 78 | 353 / 353 | 90 / 90 | yes | – |
| `index.json` | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | yes | parses, keys same, lengths same |
| `kontrola.cz.html` | 7 / 7 | 33 / 33 | 95 / 95 | 22 / 22 | yes | – |
| `login_page.cz.html` | 0 / 0 | 0 / 0 | 0 / 0 | 15 / 15 | yes | – |
| `moje_studium.cz.html` | 5 / 5 | 6 / 6 | 22 / 22 | 49 / 49 | yes | – |
| `moje_studium.en.html` | 5 / 5 | 6 / 6 | 22 / 22 | 49 / 49 | yes | – |
| `odevzdavarny.cz.html` | 5 / 5 | 8 / 8 | 20 / 20 | 29 / 29 | yes | – |
| `odevzdavarny.en.html` | 5 / 5 | 8 / 8 | 20 / 20 | 29 / 29 | yes | – |
| `portal.cz.html` | 3 / 3 | 3 / 3 | 6 / 6 | 119 / 119 | yes | – |
| `portal.en.html` | 3 / 3 | 3 / 3 | 6 / 6 | 119 / 119 | yes | – |
| `search_catalog_index.cz.html` | 2 / 2 | 3 / 3 | 11 / 11 | 26 / 26 | yes | – |
| `search_people_lide.cz.html` | 2 / 2 | 3 / 3 | 13 / 13 | 29 / 29 | yes | – |
| `search_subjects_hledani.cz.html` | 6 / 6 | 21 / 21 | 78 / 78 | 75 / 75 | yes | – |
| `studium.cz.html` | 5 / 5 | 27 / 27 | 59 / 59 | 28 / 28 | yes | – |
| `studium.default.cz.html` | 5 / 5 | 27 / 27 | 59 / 59 | 28 / 28 | yes | – |
| `studium.en.html` | 5 / 5 | 27 / 27 | 59 / 59 | 28 / 28 | yes | – |
| `study_comparison_percentil.cz.html` | 2 / 2 | 2 / 2 | 16 / 16 | 35 / 35 | yes | – |
| `study_documents_tisk.cz.html` | 3 / 3 | 3 / 3 | 11 / 11 | 45 / 45 | yes | – |
| `study_plan.cz.html` | 5 / 5 | 252 / 252 | 1296 / 1296 | 402 / 402 | yes | – |
| `study_plan.en.html` | 5 / 5 | 252 / 252 | 1296 / 1296 | 402 / 402 | yes | – |
| `study_requests_zadost.cz.html` | 1 / 1 | 3 / 3 | 5 / 5 | 20 / 20 | yes | – |
| `study_stats_stat_info.cz.html` | 7 / 7 | 52 / 52 | 106 / 106 | 35 / 35 | yes | – |
| `subject_folder_slozka.cz.html` | 4 / 4 | 6 / 6 | 9 / 9 | 37 / 37 | yes | – |
| `subject_notebook_zaznamnik.cz.html` | 1 / 1 | 1 / 1 | 9 / 9 | 29 / 29 | yes | – |
| `subject_subfolder_slozka.cz.html` | 3 / 3 | 4 / 4 | 13 / 13 | 31 / 31 | yes | – |
| `subject_tests_zaznamnik.cz.html` | 1 / 1 | 1 / 1 | 9 / 9 | 29 / 29 | yes | – |
| `subjects_list.cz.html` | 6 / 6 | 17 / 17 | 214 / 214 | 48 / 48 | yes | – |
| `subjects_list.en.html` | 6 / 6 | 17 / 17 | 214 / 214 | 48 / 48 | yes | – |
| `syllabus.cz.html` | 10 / 10 | 104 / 104 | 155 / 155 | 28 / 28 | yes | – |
| `syllabus.en.html` | 10 / 10 | 104 / 104 | 155 / 155 | 28 / 28 | yes | – |
| `teacher_profile_clovek.cz.html` | 4 / 4 | 9 / 9 | 14 / 14 | 28 / 28 | yes | – |
| `teaching_weeks.cz.html` | 2 / 2 | 14 / 14 | 69 / 69 | 29 / 29 | yes | – |
| `timetable.cz.json` | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | yes | parses, keys same, lengths same |
| `timetable.en.json` | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | yes | parses, keys same, lengths same |
