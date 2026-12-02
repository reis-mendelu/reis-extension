import { describe, it, expect } from 'vitest';
import { previewDoc } from '../previewDoc';

const head = (doc: string) => new DOMParser().parseFromString(doc, 'text/html').head;

describe('previewDoc', () => {
  it('puts a CSP that loads nothing first in the real head', () => {
    const meta = head(
      previewDoc('<html><head><title>x</title></head><body>b</body></html>')
    ).firstElementChild!;
    expect(meta.getAttribute('http-equiv')).toBe('Content-Security-Policy');
    expect(meta.getAttribute('content')).toContain("default-src 'none'");
  });

  it('a <head> in a comment or a <header> cannot move the policy', () => {
    for (const html of [
      '<!--<head>--><html><head></head><body><img src="https://x.example/t.gif"></body></html>',
      '<header>h</header><p>x</p>',
    ]) {
      const out = previewDoc(html);
      expect(head(out).firstElementChild!.getAttribute('http-equiv')).toBe(
        'Content-Security-Policy'
      );
      expect(out).not.toContain('x.example');
    }
  });

  it('leaves nothing that loads, runs or navigates', () => {
    const out = previewDoc(
      '<meta http-equiv="refresh" content="0;url=https://x.example"><a href="https://x.example">a</a>' +
        '<form action="https://x.example"><input></form><img srcset="https://x.example 1x" onerror="go()">' +
        '<iframe src="https://x.example"></iframe><p style="color:red">kept</p>'
    );
    expect(out).not.toMatch(/x\.example|onerror|<iframe|refresh/);
    // A form stays (IS wraps tables in one), without anywhere to go.
    expect(out).toContain('<form><input></form>');
    expect(out).toContain('<p style="color:red">kept</p>');
    expect(out).toContain('>a</a>');
  });

  // IS's stylesheets are links, so they are gone: the page fell back to 16px
  // Times and a 390 px phone cut its table off at the right (Kapacita).
  it('sets the page small enough to fit a phone, and lets a wider one scroll', () => {
    const h = head(previewDoc('<html><head><title>x</title></head><body>b</body></html>'));
    const csp = h.children[0]!;
    const style = h.children[1]!;
    expect(csp.getAttribute('http-equiv')).toBe('Content-Security-Policy');
    expect(style.tagName).toBe('STYLE');
    expect(style.textContent).toMatch(/html\s*\{[^}]*overflow:\s*auto/);
    expect(style.textContent).toMatch(/html\s*\{[^}]*font:[^;}]*13px/);
    expect(style.textContent).not.toMatch(/body\s*\{[^}]*(font|color)/);
  });

  it("lets the page's own styles win over the preview's", () => {
    const h = head(
      previewDoc('<html><head><style>p{color:red}</style></head><body>b</body></html>')
    );
    const styles = Array.from(h.querySelectorAll('style')).map((s) => s.textContent);
    expect(styles[styles.length - 1]).toBe('p{color:red}');
  });
});
