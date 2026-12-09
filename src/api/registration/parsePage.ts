import type { ArchRow, RegWindow, RegistrationPage } from './types';
import { cellText, parseHtml, syllabusId, toInt } from './domText';
import { facultyOfWorkplace } from './faculties';
import { archExemptionsOf } from './exemption';

// Parser for /auth/student/registrace.pl (lang=cz only, decision 15). Built
// from real pages of 8–9 Dec 2026 (__fixtures__). Columns are found by their
// header text, never by position. See CLAUDE.md "Parser Rules" before editing.

const WINDOW_HEADERS = ['Pracoviště', 'Období', 'Začátek', 'Konec'];

function headers(table: Element): string[] {
  return [...table.querySelectorAll('thead th, tr.zahlavi th')].map((th) => cellText(th));
}

function parseWindows(doc: Document): RegWindow[] {
  const windows: RegWindow[] = [];
  // The open table follows "Nyní je možné pracovat…", the announced one
  // "Termíny budoucích akcí". Walk bold labels and tables in document order.
  let open = true;
  for (const el of doc.querySelectorAll('b, table')) {
    if (el.tagName === 'B') {
      const label = cellText(el);
      if (label.startsWith('Nyní je možné')) open = true;
      else if (label.startsWith('Termíny budoucích')) open = false;
      continue;
    }
    const head = headers(el);
    if (head.join('|') !== WINDOW_HEADERS.join('|')) continue;
    for (const tr of el.querySelectorAll('tbody tr')) {
      const td = [...tr.querySelectorAll('td')].map((c) => cellText(c));
      if (td.length < 4) continue;
      const workplace = td[0] ?? '';
      windows.push({
        workplace,
        faculty: facultyOfWorkplace(workplace),
        period: td[1] ?? '',
        start: td[2] ?? '',
        end: td[3] ?? '',
        open,
      });
    }
  }
  return windows;
}

function parseArch(doc: Document): ArchRow[] | null {
  const table = [...doc.querySelectorAll('table')].find((t) => headers(t).includes('Pořadí'));
  if (!table) return null;
  const head = headers(table);
  const ix = (name: string) => head.indexOf(name);
  const rows: ArchRow[] = [];
  for (const tr of table.querySelectorAll('tbody tr')) {
    const cells = [...tr.querySelectorAll('td')];
    const at = (name: string) => cells[ix(name)];
    const code = cellText(at('Kód'));
    if (!code) continue;
    const kind = at('Pov.')?.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '';
    const limitText = cellText(at('Limit'));
    const rankText = cellText(at('Pořadí'));
    rows.push({
      code,
      name: cellText(at('Předmět')),
      subjectId: syllabusId(at('Předmět')),
      faculty: cellText(at('Fak.')),
      required: kind.replace(/\u00a0/g, ' ').trim() === 'povinný',
      credits: toInt(cellText(at('Kr.'))),
      insertedAt: cellText(at('Vloženo')),
      limit: /^\d+$/.test(limitText) ? toInt(limitText) : null,
      rank: /^\d+/.test(rankText) ? toInt(rankText) : null,
      rowId: tr.querySelector('input[name="_mazane_predmety"]')?.getAttribute('value') ?? null,
      met: null,
      reasons: [],
      exemption: null,
    });
  }
  // The Stav, IS's reasons and the žádost of each row (exemption.ts), by code.
  const extra = new Map(archExemptionsOf(doc).map((x) => [x.code, x]));
  return rows.map((r) => {
    const x = extra.get(r.code);
    return x ? { ...r, met: x.met, reasons: x.reasons, exemption: x.exemption } : r;
  });
}

export function parseRegistrationPage(html: string): RegistrationPage {
  const doc = parseHtml(html);
  const messages = [...doc.querySelectorAll('font[color="red"] b')]
    .map((b) => cellText(b))
    .filter(Boolean);
  return {
    windows: parseWindows(doc),
    arch: parseArch(doc),
    messages,
    predaneObdobi:
      doc.querySelector('input[name="predane_obdobi"]')?.getAttribute('value')?.trim() ?? '',
  };
}
