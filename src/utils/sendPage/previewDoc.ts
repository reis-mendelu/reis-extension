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

// IS's stylesheets are links, so they are gone and the page falls back to 16px
// Times: a 390 px phone cut a five-column table off at the right. 13px Arial
// (narrow enough; the system font is as wide as Times at 16px) fits that table
// in the frame, measured; a wider one (ČZU's 15-column exam list) scrolls
// sideways inside it. No text autosizing, which would undo the size on a
// phone. First in the head after the CSP, so a page's own inline styles win.
// It styles IS's markup inside the sandbox, never the app's own chrome.
const PREVIEW_CSS =
  // On html, not body: a page's own html{font} still wins by inheritance.
  'html{overflow:auto;-webkit-text-size-adjust:100%;text-size-adjust:100%;' +
  'font:13px/1.35 Arial,Helvetica,sans-serif;color:#1f2937}' +
  'body{margin:8px}' +
  'h1{font-size:1.3em}h2{font-size:1.15em}h3{font-size:1.05em}' +
  'img{max-width:100%;height:auto}';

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
  const style = doc.createElement('style');
  style.textContent = PREVIEW_CSS;
  doc.head.prepend(meta, style);
  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}
