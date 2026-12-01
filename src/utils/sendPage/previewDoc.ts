/**
 * The cleaned page as an inert document for a sandboxed iframe. Used by the
 * student's preview and the admin console; in the console the page is whatever
 * someone sent the anon RPC, so it is never rendered any other way.
 *
 * Built on the PARSED page, never by string surgery: a `<head>` inside a
 * comment or a `<header>` cannot move the policy. Everything that could load,
 * run or navigate goes (scripts, frames, meta refresh, link targets, image
 * sources), and a CSP that loads nothing is the first thing in the real head.
 */
const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:";
// Not `form`: IS wraps whole tables in one; it loses its action instead (and the
// sandbox has no allow-forms).
const ACTIVE = 'script, noscript, iframe, frame, object, embed, base, link, meta';
const URL_ATTRS = [
  'href',
  'src',
  'srcset',
  'action',
  'formaction',
  'xlink:href',
  'poster',
  'background',
];

export function previewDoc(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const el of Array.from(doc.querySelectorAll(ACTIVE))) el.remove();
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      if (/^on/i.test(attr.name) || URL_ATTRS.includes(attr.name.toLowerCase())) {
        el.removeAttribute(attr.name);
      }
    }
  }
  const meta = doc.createElement('meta');
  meta.setAttribute('http-equiv', 'Content-Security-Policy');
  meta.setAttribute('content', CSP);
  doc.head.prepend(meta);
  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}
