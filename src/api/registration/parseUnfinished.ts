import { cellText, parseHtml } from './domText';

// Parser for registrace.pl's "Neukončené předměty" (lang=cz). Built from real
// pages of 8–9 Dec 2026 (__fixtures__/page.html and the add/plan/search
// answers, which carry the same table). Read only: its boxes are PRE-CHECKED
// `_predm_neuk_pridat`, and reIS never posts them (registrationWrite.ts).

/** A subject IS says was not finished in an earlier period and must be enrolled again. */
export interface UnfinishedSubject {
  code: string;
  name: string;
  faculty: string | null;
  /** The period it was left unfinished in ("LS 2025/2026"), IS's Období. */
  period: string;
  /** IS's Poznámka, verbatim ("Předmět může být zapsán do období LS 2026/2027."). */
  note: string;
}

const HEADERS = ['Kód', 'Předmět', 'Období', 'Poznámka'];

export function parseUnfinished(html: string): UnfinishedSubject[] {
  const doc = parseHtml(html);
  // The table is found by its own boxes and headers, not by position: the
  // arch and the plan tables sit on the same page.
  const table = [...doc.querySelectorAll('table')].find((t) => {
    if (!t.querySelector('input[name="_predm_neuk_pridat"]')) return false;
    const head = [...t.querySelectorAll('thead th')].map((th) => cellText(th));
    return HEADERS.every((h) => head.includes(h));
  });
  if (!table) return [];
  const head = [...table.querySelectorAll('thead th')].map((th) => cellText(th));
  const out: UnfinishedSubject[] = [];
  for (const tr of table.querySelectorAll('tbody tr')) {
    const cells = [...tr.querySelectorAll('td')];
    const at = (name: string) => cellText(cells[head.indexOf(name)]);
    const code = at('Kód');
    if (!code) continue;
    out.push({
      code,
      name: at('Předmět'),
      faculty: at('Fak.') || null,
      period: at('Období'),
      note: at('Poznámka'),
    });
  }
  return out;
}
