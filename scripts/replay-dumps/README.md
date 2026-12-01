# School replay dumps

One folder per **verified** school (spec `docs/superpowers/specs/2026-12-01-reis-on-every-uis-school-design.md`,
Q4): one student's IS pages, anonymised, with the dump's `index.json` (host, and each page's method, path,
status, content type and file). `scripts/lib/__tests__/replay<School>.test.ts` runs the whole sync
(`collectRealData`) over it through `createReplayFetch` (`scripts/lib/replayFetch.ts`) and compares the result
with a committed snapshot under `scripts/lib/__tests__/__golden__/`.

This repository is public. A folder holds only pages that were anonymised (see its `ANONYMISATION.md`) and
only the pages the sync actually requests: `index.json` lists exactly the snapshot's `served` files, and the
folder holds nothing else besides `index.json` and `ANONYMISATION.md` (`createReplayFetch` refuses the dump
otherwise), so no page can sit here unreplayed and unchecked. Before adding a page, audit it for every kind of personal data, in the visible
text, in attributes (`title`, `aria-label`, `value`, `data-*`), in scripts and inline JSON, in URLs, and in
every decoded `back=` (base64) link. At least:

- names (all forms: full, initial + surname, declined, unaccented, percent-encoded), logins, e-mails, phones;
- student, person, card and study ids, rodné číslo, ID-card and passport numbers;
- birth date and place, nationality, addresses (permanent, postal), secondary school and IZO, prior studies;
- bank accounts and other financial ids, data-box ids, websites and social handles;
- photos (replace with a plain image of the same size);
- session and redirect tokens (`serializace=`, `klic=`, `UISAuth`, Google `usg`/`ust`), CSRF values;
- analytics and tracking ids that follow one person across pages (Google tag `user_id`, `client_id`,
  `transaction_id`, `_ga` cookies), and any other UUID, long hex or long token: work out what it is first.

Record each replacement in the folder's `ANONYMISATION.md`.

- `czu/` — ČZU Praha, 2026-10-26, 22 of the 47 anonymised pages (no exam terms in it: the dump was taken
  before the exam period). The other 25, among them the personal-data check page and the people search, are
  not committed because nothing in the sync reads them.
