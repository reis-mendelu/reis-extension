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
