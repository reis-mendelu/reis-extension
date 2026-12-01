import { describe, it, expect } from 'vitest';
import { previewDoc } from '../previewDoc';

describe('previewDoc', () => {
  it('puts a CSP that loads nothing first in the head', () => {
    const doc = previewDoc(
      '<!DOCTYPE html><html><head><title>x</title></head><body>b</body></html>'
    );
    expect(doc).toMatch(
      /<head><meta http-equiv="Content-Security-Policy" content="default-src 'none';/
    );
  });

  it('wraps a fragment in a document with the CSP', () => {
    expect(previewDoc('<p>x</p>')).toContain("default-src 'none'");
  });
});
