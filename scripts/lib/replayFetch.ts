import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A `fetch` that answers from a saved IS dump instead of the network, so the
 * whole sync (`collectRealData`) runs offline over one student's pages. That
 * is how a school becomes "verified" (spec 2026-12-01, Q4): its anonymised dump
 * replays to a committed snapshot in CI.
 *
 * A dump is a folder with an `index.json` (as `is-dump.mjs` writes it, see
 * ~/Documents/reis/research/czu-dump) naming the IS host and, for each page,
 * the method, path with query, status, content type and the file holding it.
 */
export interface DumpIndex {
  host: string;
  pages: DumpPage[];
}

interface DumpPage {
  file: string;
  path: string;
  method: string;
  status: number;
  type?: string;
}

export interface ReplayFetch {
  /** The IS host the dump was taken from. */
  host: string;
  fetch: typeof fetch;
  /** Requests the dump had no page for, sorted, as `METHOD host/path?query`. */
  misses(): string[];
  /** Dump files that were served at least once, sorted. */
  served(): string[];
  /** Requests answered by the closest page rather than an exact one, as `KEY -> file`. */
  defaulted(): string[];
}

/**
 * The lookup key of a request: method, path and the query's parameters
 * sorted. IS joins parameters with `;`, the app sometimes with `&`, and IS's
 * own links carry empty segments (`slozka.pl?;id=494`), so none of that may
 * decide whether a page is found. Neither may `_m`, which only tells IS which
 * menu item to highlight. The host is not part of the key, and neither is a
 * POST body: a dump holds one answer per URL, so the timetable POST
 * (`rozvrhy_view.pl`) replays the same page whatever filter the app sends.
 */
export function replayKey(method: string, url: string): string {
  const { pathname, params } = splitUrl(url);
  return `${method.toUpperCase()} ${pathname}${params.length ? `?${params.join(';')}` : ''}`;
}

function splitUrl(url: string): { pathname: string; params: string[] } {
  const u = new URL(url, 'https://replay.invalid');
  const params = u.search
    .replace(/^\?/, '')
    .split(/[;&]/)
    .filter((p) => p && !p.startsWith('_m='))
    .sort();
  return { pathname: u.pathname, params };
}

/**
 * The page for a request that leaves params out. IS fills an omitted param
 * with the student's default (current study, current period, Czech), and a
 * dump spells every one out, so `list.pl?lang=cz` is the dump's
 * `list.pl?studium=…;obdobi=…;lang=cz`. Of the pages with the same method and
 * path whose params include all of the request's, the one adding the fewest
 * wins; a tie is no answer, never a guess.
 */
function closestPage(pages: DumpPage[], method: string, url: string): DumpPage | undefined {
  const want = splitUrl(url);
  let best: DumpPage[] = [];
  let bestExtra = Infinity;
  for (const p of pages) {
    if (p.method.toUpperCase() !== method.toUpperCase()) continue;
    const have = splitUrl(p.path);
    if (have.pathname !== want.pathname || !want.params.every((x) => have.params.includes(x)))
      continue;
    const extra = have.params.length - want.params.length;
    if (extra < bestExtra) [best, bestExtra] = [[p], extra];
    else if (extra === bestExtra) best.push(p);
  }
  return best.length === 1 ? best[0] : undefined;
}

/** Files a dump folder may hold besides the pages its index lists. */
const DUMP_DOCS = new Set(['index.json', 'ANONYMISATION.md']);

/**
 * The repo is public, and a page that index.json leaves out is never replayed,
 * so no test would ever notice it was not cleaned. Every file in the folder is
 * a listed page or one of DUMP_DOCS.
 */
function assertNothingUnlisted(dir: string, index: DumpIndex): void {
  const listed = new Set(index.pages.map((p) => p.file));
  const extra = readdirSync(dir).filter((f) => !listed.has(f) && !DUMP_DOCS.has(f));
  if (extra.length)
    throw new Error(`replay: ${dir} holds files index.json does not list: ${extra.join(', ')}`);
}

export function readDumpIndex(dir: string): DumpIndex {
  return JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as DumpIndex;
}

export function createReplayFetch(
  dir: string,
  opts: {
    /**
     * Other hosts to answer as if they were the dump's: the app still builds
     * every IS URL on `BASE_URL` (src/api/client.ts) until the runtime school
     * lands, so a replay of another school passes that host here.
     */
    alsoServe?: string[];
  } = {}
): ReplayFetch {
  const index = readDumpIndex(dir);
  assertNothingUnlisted(dir, index);
  const hosts = new Set([index.host, ...(opts.alsoServe ?? [])]);
  const byKey = new Map<string, DumpPage>();
  for (const p of index.pages) {
    const key = replayKey(p.method, p.path);
    const twin = byKey.get(key);
    if (twin) throw new Error(`replay: ${twin.file} and ${p.file} answer the same request ${key}`);
    byKey.set(key, p);
  }
  const misses = new Set<string>();
  const served = new Set<string>();
  const defaulted = new Set<string>();

  const replay = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init.method ?? (input instanceof Request ? input.method : 'GET');
    const u = new URL(url);
    const key = replayKey(method, url);
    let page = hosts.has(u.host) ? byKey.get(key) : undefined;
    if (!page && hosts.has(u.host)) {
      page = closestPage(index.pages, method, url);
      if (page) defaulted.add(`${key} -> ${page.file}`);
    }
    if (!page) {
      misses.add(`${key.split(' ')[0]} ${u.host}${key.slice(key.indexOf(' ') + 1)}`);
      return new Response('', { status: 404, statusText: 'Not in the dump' });
    }
    served.add(page.file);
    return new Response(readFileSync(join(dir, page.file)), {
      status: page.status,
      headers: page.type ? { 'content-type': page.type } : {},
    });
  };

  return {
    host: index.host,
    fetch: replay as typeof fetch,
    misses: () => [...misses].sort(),
    served: () => [...served].sort(),
    defaulted: () => [...defaulted].sort(),
  };
}
