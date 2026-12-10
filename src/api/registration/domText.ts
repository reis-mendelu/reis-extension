/** Text of a node with IS's &nbsp; turned into spaces and whitespace collapsed. */
export function cellText(node: Element | null | undefined): string {
  return (node?.textContent ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The subject id from a syllabus link (`syllabus.pl?predmet=167307`). */
export function syllabusId(node: Element | null | undefined): string {
  const href = node?.querySelector('a[href*="predmet="]')?.getAttribute('href') ?? '';
  return /predmet=(\d+)/.exec(href)?.[1] ?? '';
}

export function toInt(text: string): number {
  const n = parseInt(text, 10);
  return Number.isFinite(n) ? n : 0;
}

export function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}
