// Parsers for the žádost o výjimku (exception request) IS offers on a subject the
// student cannot get: a red arch row of registrace.pl and the form of
// zadani_zadosti.pl. Built from real pages of 9 Dec 2026 (__fixtures__/zadost).
// Columns and tables are found by their header text, never by position. See
// CLAUDE.md "Parser Rules" before editing. Shared code: imports only domText.

import { cellText as text, parseHtml as parse } from './domText';

/** What the arch row's Žádost cell says. Read from IS on every load; reIS stores nothing. */
export type ExemptionState =
  /** IS offers a žádost (icon `zadost-nova`); `href` is the form page, absolute path. */
  | { kind: 'available'; href: string }
  /** Seen only as IS's help page names them (blue, green, red): read by title text. */
  | { kind: 'waiting' | 'approved' | 'rejected'; label: string; sentOn: string | null }
  /** An icon reIS does not know: shown as IS names it. */
  | { kind: 'other'; label: string; sysid: string };

export interface ArchExemption {
  code: string;
  /** The Stav icon: true Splněn (green), false Nesplněn (red), null anything else. */
  met: boolean | null;
  statusLabel: string;
  /** IS's reasons from "Přehled chyb a upozornění", only its Nesplněno rows. */
  reasons: string[];
  /** null = an empty Žádost cell. */
  exemption: ExemptionState | null;
}

export interface ExemptionForm {
  action: string;
  /** From IS's h1 "Zadání žádosti o výjimku - PLA Plavání". */
  title: string;
  /** Every hidden field, in IS's own order. Never built by reIS. */
  hidden: Array<[string, string]>;
  reasonField: string;
  submit: [string, string];
}

const STUDENT_PATH = '/auth/student/';
const LIMIT_REASON = 'Překročen limit přihlášených.';

function attr(node: Element | null | undefined, name: string): string {
  return (node?.getAttribute(name) ?? '').replace(/\u00a0/g, ' ').trim();
}

function headers(table: Element): string[] {
  return [...table.querySelectorAll('thead th, tr.zahlavi th')].map((th) => text(th));
}

function tableWith(doc: Document, header: string): Element | undefined {
  return [...doc.querySelectorAll('table')].find((t) => headers(t).includes(header));
}

/** IS links relative to /auth/student/; made an absolute path on IS. */
function studentPath(href: string): string {
  if (href.startsWith('/')) return href;
  return STUDENT_PATH + href.replace(/^\.\//, '');
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** A žádost icon by its sysid and title. Unknown icons stay as IS names them. */
export function classifyExemption(
  sysid: string,
  label: string,
  href: string | null
): ExemptionState {
  if (sysid === 'zadost-nova' && href) return { kind: 'available', href: studentPath(href) };
  const words = fold(`${sysid} ${label}`);
  const sentOn = /\d{1,2}\.\s?\d{1,2}\.\s?\d{4}/.exec(label)?.[0] ?? null;
  // Rejected, then waiting, then approved: "čeká na schválení" names approval
  // but is still waiting. Approved only by its past participle.
  if (/zamit|neschval|neudel/.test(words)) return { kind: 'rejected', label, sentOn };
  if (/ceka|podan|nevyriz|vyrizuje/.test(words)) return { kind: 'waiting', label, sentOn };
  if (/schvalen|udelen|vyhoven/.test(words)) return { kind: 'approved', label, sentOn };
  return { kind: 'other', label, sysid };
}

function exemptionOf(cell: Element | undefined): ExemptionState | null {
  const icon = cell?.querySelector('[data-sysid]');
  if (!icon) return null;
  const href = icon.closest('a')?.getAttribute('href') ?? null;
  const label = attr(icon, 'title') || attr(icon, 'aria-label');
  return classifyExemption(attr(icon, 'data-sysid'), label, href);
}

/** "Plavání (PLA)" → its Nesplněno reasons, keyed by the code in brackets. */
function reasonsByCode(doc: Document): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const table = tableWith(doc, 'Důvod');
  if (!table) return out;
  const head = headers(table);
  for (const tr of table.querySelectorAll('tbody tr')) {
    const cells = [...tr.querySelectorAll('td')];
    const stav = cells[head.indexOf('Stav')]?.querySelector('[data-sysid]');
    if (attr(stav, 'data-sysid') !== 'stav-nesplneno') continue;
    const code = /\(([^()]+)\)\s*$/.exec(text(cells[head.indexOf('Důvod')]))?.[1];
    if (!code) continue;
    const detail = cells[head.indexOf('Detail')];
    const items = [...(detail?.querySelectorAll('li') ?? [])].map(text).filter(Boolean);
    // No list: the cell's own text, so a reason is never lost (decision 1 reads it).
    if (items.length === 0 && text(detail)) items.push(text(detail));
    out.set(code, [...(out.get(code) ?? []), ...items]);
  }
  return out;
}

/** Each arch row's Stav, IS's reasons and its žádost, from a parsed registrace.pl page. */
export function archExemptionsOf(doc: Document): ArchExemption[] {
  const table = tableWith(doc, 'Pořadí');
  if (!table) return [];
  const head = headers(table);
  const reasons = reasonsByCode(doc);
  const rows: ArchExemption[] = [];
  for (const tr of table.querySelectorAll('tbody tr')) {
    const cells = [...tr.querySelectorAll('td')];
    const code = text(cells[head.indexOf('Kód')]);
    if (!code) continue;
    const stav = cells[head.indexOf('Stav')]?.querySelector('[data-sysid]');
    const sysid = attr(stav, 'data-sysid');
    rows.push({
      code,
      met:
        sysid === 'zapis-predmetu-splneno'
          ? true
          : sysid === 'zapis-predmetu-nesplneno'
            ? false
            : null,
      statusLabel: attr(stav, 'title') || attr(stav, 'aria-label'),
      reasons: reasons.get(code) ?? [],
      exemption: exemptionOf(cells[head.indexOf('Žádost')]),
    });
  }
  return rows;
}

export function parseArchExemptions(html: string): ArchExemption[] {
  return archExemptionsOf(parse(html));
}

/**
 * Decision 1: reIS offers the žádost only when the row is red for its limit.
 * IS says an unmet prerequisite is no reason, so any other reason is shown, not
 * offered. With no reason listed, the queue decides (Pořadí past the Limit).
 */
export function isOverLimit(
  row: Pick<ArchExemption, 'met' | 'reasons'>,
  limit: number | null,
  rank: number | null
): boolean {
  if (row.met !== false) return false;
  if (row.reasons.length > 0) return row.reasons.every((r) => r === LIMIT_REASON);
  return limit !== null && rank !== null && rank > limit;
}

/** The form of zadani_zadosti.pl, or null on any other page. */
export function parseExemptionForm(html: string): ExemptionForm | null {
  const doc = parse(html);
  const form = [...doc.querySelectorAll('form')].find((f) =>
    (f.getAttribute('action') ?? '').endsWith('zadani_zadosti.pl')
  );
  const area = form?.querySelector('textarea[name]');
  const button = form?.querySelector('input[type="submit"][name]');
  if (!form || !area || !button) return null;
  return {
    action: studentPath(attr(form, 'action')),
    title: text(doc.querySelector('h1')).replace(/^Zadání žádosti o výjimku\s*-\s*/, ''),
    hidden: [...form.querySelectorAll('input[type="hidden"][name]')].map((i): [string, string] => [
      attr(i, 'name'),
      i.getAttribute('value') ?? '',
    ]),
    reasonField: attr(area, 'name'),
    submit: [attr(button, 'name'), button.getAttribute('value') ?? ''],
  };
}

/** IS's red error box on a page it handed back, '' if none (the form's blue note is not one). */
export function isErrorMessage(html: string): string {
  return text(parse(html).querySelector('.uis_msg.error .text'));
}
