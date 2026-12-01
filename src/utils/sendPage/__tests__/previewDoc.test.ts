import { describe, it, expect } from 'vitest';
import { formatSize, previewDoc, removedItems } from '../previewDoc';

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

describe('formatSize', () => {
  it('reads as kB under a megabyte and MB above', () => {
    expect(formatSize(38 * 1024)).toBe('38 kB');
    expect(formatSize(10)).toBe('1 kB');
    expect(formatSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
});

describe('removedItems', () => {
  it('lists what was found, people and contacts with their counts', () => {
    expect(
      removedItems({
        name: true,
        studentId: true,
        login: false,
        email: false,
        studyIds: false,
        birthDate: false,
        people: 14,
        contacts: 0,
      })
    ).toEqual([{ key: 'name' }, { key: 'studentId' }, { key: 'people', count: 14 }]);
  });
});
