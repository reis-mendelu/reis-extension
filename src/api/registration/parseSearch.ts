import type { RegSubject } from './types';
import { cellText, parseHtml, syllabusId, toInt } from './domText';

// Parser for registrace.pl's "Výsledek hledání" (`_predm_dohledat`). Built from
// a real page of 8 Dec 2026. The faculty is in the Období column
// ("LS 2026/2027 - CSA CP"), the first word after the dash.

export function parseSearchResults(html: string): RegSubject[] {
  const doc = parseHtml(html);
  const table = [...doc.querySelectorAll('table')].find((t) => {
    const head = [...t.querySelectorAll('thead th')].map((th) => cellText(th));
    return head.includes('Název') && head.includes('Období') && head.includes('Kód');
  });
  if (!table) return [];
  const head = [...table.querySelectorAll('thead th')].map((th) => cellText(th));
  const results: RegSubject[] = [];
  for (const tr of table.querySelectorAll('tbody tr')) {
    const cells = [...tr.querySelectorAll('td')];
    const at = (name: string) => cells[head.indexOf(name)];
    const box = tr.querySelector('input[name="_predm_pridat"]');
    if (!box) continue;
    const period = cellText(at('Období'));
    results.push({
      subjectId: syllabusId(at('Název')),
      addValue: box.getAttribute('value') ?? '',
      code: cellText(at('Kód')),
      name: cellText(at('Název')),
      faculty: /\s-\s(\S+)/.exec(period)?.[1] ?? null,
      credits: toInt(cellText(at('Kr.'))),
      language: cellText(at('Jaz.')) || null,
    });
  }
  return results;
}
