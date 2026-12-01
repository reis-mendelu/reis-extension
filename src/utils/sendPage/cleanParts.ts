/**
 * The structural steps of cleanIsPage: what is removed outright, link
 * parameters, person links, and the personal-data block. Each step mutates the
 * parsed document and reports what it found; none of them reads text values
 * other than to replace them.
 */

/** Elements that carry no evidence about the page's structure and may carry secrets. */
const NOISE = 'script, style, noscript, link, meta, base, iframe, object, embed, input';

export function removeNoise(doc: Document): void {
  for (const el of Array.from(doc.querySelectorAll(NOISE))) {
    // The charset declaration is harmless and keeps the preview readable.
    if (el.tagName === 'META' && el.hasAttribute('charset')) continue;
    // Visible inputs stay (a form's shape is evidence); hidden ones carry state.
    if (el.tagName === 'INPUT' && (el.getAttribute('type') ?? '').toLowerCase() !== 'hidden')
      continue;
    el.remove();
  }
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
      else if (/^\s*javascript:/i.test(attr.value)) el.setAttribute(attr.name, '#');
    }
  }
  const walker = doc.createTreeWalker(doc.documentElement, 128 /* NodeFilter.SHOW_COMMENT */);
  const comments: Node[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) comments.push(n);
  for (const c of comments) c.parentNode?.removeChild(c);
}

// Whole parameter names, so `design=` or `keyword=` are kept.
const TOKEN_KEY =
  /^(?:[a-z]*_)?(?:token|sid|sessid|session(?:_?id)?|auth|key|api_?key|hash|csrf|nonce|sig|signature|ticket)$/i;
const STUDY_KEY = /^(studium|obdobi)$/i;

/** A value that looks generated rather than chosen: long, letters and digits mixed. */
function tokenLike(v: string): boolean {
  return v.length >= 16 && /[a-z]/i.test(v) && /\d/.test(v) && /^[\w\-.%~+/=]+$/.test(v);
}

/**
 * Cleans the query of one URL: study and period ids become 0, token-like
 * parameters go. IS separates parameters with `;`, other software with `&`.
 */
export function cleanUrl(url: string, onStudy: () => void): string {
  const q = url.indexOf('?');
  if (q < 0) return url;
  const hashAt = url.indexOf('#', q);
  const query = url.slice(q + 1, hashAt < 0 ? undefined : hashAt);
  const tail = hashAt < 0 ? '' : url.slice(hashAt);
  const parts = query.split(/([;&])/);
  const kept: string[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const part = parts[i] ?? '';
    const [key = '', value = ''] = part.split('=');
    if (STUDY_KEY.test(key)) {
      if (value !== '0') onStudy();
      kept.push(`${key}=0`);
    } else if (TOKEN_KEY.test(key) || tokenLike(value)) {
      continue;
    } else if (part) {
      kept.push(part);
    }
  }
  const sep = query.includes(';') ? ';' : '&';
  return `${url.slice(0, q)}?${kept.join(sep)}${tail}`;
}

export function cleanLinks(doc: Document): boolean {
  let studyIds = false;
  const mark = () => (studyIds = true);
  for (const el of Array.from(doc.querySelectorAll('[href], [src], [action]'))) {
    for (const name of ['href', 'src', 'action']) {
      const v = el.getAttribute(name);
      if (v !== null) el.setAttribute(name, cleanUrl(v, mark));
    }
  }
  // Ids nested inside a value IS uses as a back-link (`zpet=…?studium=1,obdobi=2`)
  // and anywhere else an attribute carries them.
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      const after = attr.value.replace(/(studium|obdobi)(=|%3D)(?!0(?!\d))\d+/gi, (_m, k, eq) => {
        mark();
        return `${k}${eq}0`;
      });
      if (after !== attr.value) el.setAttribute(attr.name, after);
    }
  }
  // The study switcher lists the student's studies by id.
  for (const opt of Array.from(
    doc.querySelectorAll('select[name="studium"] option, select[name="obdobi"] option')
  )) {
    if (opt.getAttribute('value') && opt.getAttribute('value') !== '0') mark();
    opt.setAttribute('value', '0');
  }
  return studyIds;
}

const PERSON_HREF = /(?:clovek|osoba)\.pl\?(?:[^#]*[;&])?id=\d+/;

/**
 * Every link to a person page becomes "Osoba N" (N by first appearance), and its
 * id becomes N. Returns the names seen, mapped to their label, so the caller can
 * replace the same names where they appear without a link. A link to the
 * student's own page is reported through `isOwner` and not counted.
 */
export function cleanPeople(
  doc: Document,
  isOwner: (name: string) => boolean
): { names: Map<string, string>; ownerSeen: boolean } {
  const byId = new Map<string, number>();
  const names = new Map<string, string>();
  let ownerSeen = false;
  for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
    const href = a.getAttribute('href') ?? '';
    if (!PERSON_HREF.test(href)) continue;
    const id = /(?:[?;&])id=(\d+)/.exec(href)?.[1] ?? '';
    const name = (a.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (name && isOwner(name)) {
      ownerSeen = true;
      a.setAttribute('href', href.replace(/([?;&])id=\d+/, '$1id=0'));
      a.textContent = 'Student';
      continue;
    }
    let n = byId.get(id);
    if (n === undefined) {
      n = byId.size + 1;
      byId.set(id, n);
    }
    const label = `Osoba ${n}`;
    a.setAttribute('href', href.replace(/([?;&])id=\d+/, `$1id=${n}`));
    if (name) {
      a.textContent = label;
      if (name.length >= 3 && !names.has(name)) names.set(name, label);
    }
  }
  return { names, ownerSeen };
}

const BIRTH_LABEL = /^(datum narození|date of birth)\s*:?$/i;
const PRIVATE_LABEL =
  /^(datum narození|date of birth|rodné číslo|birth number|místo narození|place of birth)\s*:?$/i;
const DATE = /\d{1,2}\.\s?\d{1,2}\.\s?\d{4}|\d{4}-\d{2}-\d{2}/;

const cellText = (el: Element) => (el.textContent ?? '').replace(/\u00a0/g, ' ').trim();

/**
 * Private rows are blanked by their label wherever they stand. The
 * personal-data block is any table with a date-of-birth row: in it, any other
 * date is blanked too. Dates elsewhere on the page (exam terms) are kept.
 */
export function cleanPersonalBlock(doc: Document): boolean {
  let found = false;
  for (const table of Array.from(doc.querySelectorAll('table'))) {
    const rows = Array.from(table.querySelectorAll('tr')).map((tr) =>
      Array.from(tr.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
    );
    const personal = rows.some((cells) => cells[0] && BIRTH_LABEL.test(cellText(cells[0])));
    for (const [label, ...values] of rows) {
      if (!label) continue;
      const isPrivate = PRIVATE_LABEL.test(cellText(label));
      if (isPrivate) found = true;
      for (const v of values)
        if (isPrivate || (personal && DATE.test(cellText(v)))) v.textContent = '';
    }
    if (personal) found = true;
  }
  return found;
}
