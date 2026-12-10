import { describe, expect, it } from 'vitest';
import cs from '../../i18n/locales/cs.json';
import en from '../../i18n/locales/en.json';

/**
 * Registrace never shows the student's place in IS's queue (Dominik
 * 2026-12-10, rule 8): only "✓ v IS", "Za limitem N" with Požádat o výjimku,
 * or the žádost's state. The place is a number IS moves all the time, and the
 * redesign removed it on purpose; a reused string must not bring it back.
 */
function strings(node: unknown, path = ''): [string, string][] {
  if (typeof node === 'string') return [[path, node]];
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

describe('Registrace shows no queue place (rule 8)', () => {
  it.each([
    ['cs', cs],
    ['en', en],
  ])('no %s registration string takes {rank}', (_, locale) => {
    const withRank = strings((locale as Record<string, unknown>).registration).filter(([, v]) =>
      v.includes('{rank}')
    );
    expect(withRank).toEqual([]);
  });
});
