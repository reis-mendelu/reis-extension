/**
 * IS's "Zobrazit důvod" page (terminy_seznam.pl?…;zobraz_duvod=1), the parts
 * reIS reads. The reason tables are verbatim from IS (a real student account,
 * read 2026-12-10); the page around them is cut to what the parser has to step
 * over: a navigation table before it, no ids or classes on either.
 */

const NAV = `<table><tbody><tr><td><a href="/auth/student/moje_studium.pl?lang=cz">Moje studium</a></td><td><a href="/auth/student/pruchod_studiem.pl?lang=cz">E-index</a></td></tr></tbody></table>`;

const page = (reasonTable: string) =>
  `<html><body><main><div class="uis-breadcrumb">Termíny zkoušek</div>${NAV}${reasonTable}</main></body></html>`;

export const ONE_REASON_PAGE = page(
  `<table><tbody><tr class=""><td class="odsazena" valign="top" align="left"><b>Důvod: </b></td><td class="odsazena" align="left">Na tento termín se ještě nelze přihlašovat. Přihlášení bude možné od 11. 12. 2026 09:00.</td></tr></tbody></table>`
);

export const TWO_REASONS_PAGE = page(
  `<table><tbody><tr class=""><td class="odsazena" valign="top" align="left"><b>Důvod: </b></td><td class="odsazena" align="left">Existuje přihlášení na termín stejného druhu, ze kterého se lze odhlásit.</td></tr><tr class=""><td class="odsazena" align="left"></td><td class="odsazena" align="left">Tento termín je již obsazený.</td></tr></tbody></table>`
);

export const NO_CREDIT_PAGE = page(
  `<table><tbody><tr class=""><td class="odsazena" valign="top" align="left"><b>Důvod: </b></td><td class="odsazena" align="left">Nemáte udělen úspěšný zápočet, proto se na termín nemůžete přihlásit.</td></tr></tbody></table>`
);

/** A sentence reIS has never seen: shown as IS words it. Made up. */
export const UNKNOWN_REASON_PAGE = page(
  `<table><tbody><tr class=""><td class="odsazena" valign="top" align="left"><b>Důvod: </b></td><td class="odsazena" align="left">Termín je vyhrazen pro studenty jiného oboru.</td></tr></tbody></table>`
);

/** What an expired session answers instead: the login page, no reason table. */
export const LOGIN_PAGE = `<html><body><form action="/system/login.pl"><input name="credential_0"></form></body></html>`;
