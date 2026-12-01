import type { Removed } from './cleanIsPage';

/**
 * The cleaned page as a document safe to show in a sandboxed iframe: a CSP
 * that lets nothing load (no image, font or stylesheet from IS or anywhere) and
 * inline styles only. Used by the student's preview and the admin console; in
 * the console the page is whatever someone sent the anon RPC, so it is never
 * rendered any other way.
 */
const CSP =
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">';

export function previewDoc(html: string): string {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}${CSP}`);
  return `<!DOCTYPE html><html><head>${CSP}</head><body>${html}</body></html>`;
}

/** "38 kB" / "1.2 MB", for the consent text. */
export function formatSize(bytes: number): string {
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} kB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

type Item = { key: keyof Removed; count?: number };

/** What the consent text lists as removed, in a fixed order; empty when nothing was found. */
export function removedItems(r: Removed): Item[] {
  const out: Item[] = [];
  const flags: (keyof Removed)[] = ['name', 'studentId', 'login', 'email', 'birthDate', 'studyIds'];
  for (const k of flags) if (r[k]) out.push({ key: k });
  if (r.people > 0) out.push({ key: 'people', count: r.people });
  if (r.contacts > 0) out.push({ key: 'contacts', count: r.contacts });
  return out;
}
