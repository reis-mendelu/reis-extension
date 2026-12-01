import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * One golden case: a parser run over real IS Mendelu pages from the repo's
 * fixtures. `run` gets `read(path)` (relative to the repo root) instead of the
 * text, so the case table itself records which fixture files it covers and the
 * coverage test can prove no MENDELU fixture is left out.
 */
export interface GoldenCase {
  /** File name of the snapshot under `__golden__/`, without `.json`. */
  name: string;
  run: (read: (path: string) => string) => unknown;
}

export const readFixtures = new Set<string>();

export function read(path: string): string {
  readFixtures.add(path);
  return readFileSync(resolve(process.cwd(), path), 'utf8');
}

export const doc = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');

export const API_FX = 'src/api/__tests__/fixtures';
export const IMP_FX = 'src/api/impersonation/__tests__/fixtures';

/** `[[name, path], …]` for every language of a fixture that exists in both. */
export const bothLangs = (dir: string, stem: string): ['cz' | 'en', string][] => [
  ['cz', `${dir}/${stem}.cz.html`],
  ['en', `${dir}/${stem}.en.html`],
];
