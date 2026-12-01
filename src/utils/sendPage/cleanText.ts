/**
 * Text helpers for cleanIsPage: replace a pattern in every text node and every
 * attribute of a parsed page, and say how many times it matched.
 *
 * No lookbehind anywhere: older iOS WebViews reject it when the regex is built.
 * A word boundary that understands Czech letters is a captured prefix instead.
 */

const NOT_WORD = '[^\\p{L}\\p{N}]';

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** `word` as a whole word (letters and digits of any script), case-insensitive. */
export function wholeWord(word: string): RegExp {
  return new RegExp(`(^|${NOT_WORD})(${escapeRegExp(word)})(?![\\p{L}\\p{N}])`, 'giu');
}

/** Words in order, separated by any run of spaces (IS uses non-breaking ones). */
export function wholeWords(words: string[]): RegExp {
  const body = words.map(escapeRegExp).join('[\\s\\u00a0]+');
  return new RegExp(`(^|${NOT_WORD})(${body})(?![\\p{L}\\p{N}])`, 'giu');
}

/** A run of digits not inside a longer run. */
export function wholeNumber(digits: string): RegExp {
  return new RegExp(`(^|\\D)(${escapeRegExp(digits)})(?!\\d)`, 'g');
}

export interface Replacer {
  pattern: RegExp;
  /** Built by wholeWord/wholeNumber: group 1 is a kept prefix, group 2 the match. */
  prefixed?: boolean;
  to: string | ((match: string) => string);
}

function applyOne(text: string, r: Replacer, onHit: (m: string) => void): string {
  return text.replace(r.pattern, (...args: unknown[]) => {
    const whole = args[0] as string;
    const prefix = r.prefixed ? (args[1] as string) : '';
    const found = r.prefixed ? (args[2] as string) : whole;
    onHit(found);
    return prefix + (typeof r.to === 'string' ? r.to : r.to(found));
  });
}

function textNodes(doc: Document): Text[] {
  const out: Text[] = [];
  const walker = doc.createTreeWalker(doc.documentElement, 4 /* NodeFilter.SHOW_TEXT */);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  return out;
}

/**
 * Applies `r` to every text node and, unless `textOnly`, every attribute value.
 * Returns the distinct matches it replaced (case-folded).
 */
export function replaceEverywhere(
  doc: Document,
  r: Replacer,
  { textOnly = false }: { textOnly?: boolean } = {}
): Set<string> {
  const hits = new Set<string>();
  const onHit = (m: string) => hits.add(m.toLowerCase().replace(/[\s\u00a0]/g, ''));
  for (const node of textNodes(doc)) {
    const before = node.data;
    const after = applyOne(before, r, onHit);
    if (after !== before) node.data = after;
  }
  if (textOnly) return hits;
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      const after = applyOne(attr.value, r, onHit);
      if (after !== attr.value) el.setAttribute(attr.name, after);
    }
  }
  return hits;
}
