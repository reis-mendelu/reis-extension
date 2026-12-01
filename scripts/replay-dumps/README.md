# School replay dumps

One folder per **verified** school (spec `docs/superpowers/specs/2026-12-01-reis-on-every-uis-school-design.md`,
Q4): one student's IS pages, anonymised, with the dump's `index.json` (host, and each page's method, path,
status, content type and file). `scripts/lib/__tests__/replay<School>.test.ts` runs the whole sync
(`collectRealData`) over it through `createReplayFetch` (`scripts/lib/replayFetch.ts`) and compares the result
with a committed snapshot under `scripts/lib/__tests__/__golden__/`.

This repository is public. A folder holds only pages that were anonymised (see its `ANONYMISATION.md`) and
only the pages the sync actually requests (the snapshot's `served` list); `index.json` lists those and no
others. Before adding a page, search it, its attributes and its decoded `back=` links for names, logins,
student and person ids, e-mails and phone numbers.

- `czu/` — ČZU Praha, 2026-10-26, 22 of the 47 anonymised pages (no exam terms in it: the dump was taken
  before the exam period). The other 25, among them the personal-data check page and the people search, are
  not committed because nothing in the sync reads them.
