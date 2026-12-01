import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { createReplayFetch, replayKey } from '../replayFetch';

type Page = {
  file: string;
  path: string;
  method?: string;
  body: string;
  status?: number;
  type?: string;
};

function dump(pages: Page[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'replay-'));
  for (const p of pages) writeFileSync(join(dir, p.file), p.body);
  const index = {
    host: 'is.example.cz',
    pages: pages.map((p) => ({
      file: p.file,
      path: p.path,
      method: p.method ?? 'GET',
      status: p.status ?? 200,
      type: p.type ?? (p.file.endsWith('.json') ? 'application/json' : 'text/html; charset=UTF-8'),
    })),
  };
  writeFileSync(join(dir, 'index.json'), JSON.stringify(index));
  return dir;
}

describe('replayKey', () => {
  it('ignores the order of query params and IS’s ; vs & separators', () => {
    expect(replayKey('GET', 'https://x/auth/a.pl?studium=1;obdobi=2;lang=cz')).toBe(
      replayKey('get', 'https://y/auth/a.pl?lang=cz&obdobi=2&studium=1')
    );
  });

  it('drops the empty segments IS leaves in its own links', () => {
    expect(replayKey('GET', 'https://x/auth/s.pl?;id=4')).toBe(
      replayKey('GET', 'https://x/auth/s.pl?id=4')
    );
    expect(replayKey('GET', 'https://x/p.pl?a=1;;b=2')).toBe(
      replayKey('GET', 'https://x/p.pl?b=2;a=1')
    );
  });

  // `_m` only tells IS which menu item to highlight.
  it('ignores IS’s menu param _m', () => {
    expect(replayKey('GET', 'https://x/auth/wifi/certifikat.pl?_m=177')).toBe(
      replayKey('GET', 'https://x/auth/wifi/certifikat.pl')
    );
  });

  it('keeps the method and the path apart', () => {
    expect(replayKey('POST', 'https://x/a.pl')).not.toBe(replayKey('GET', 'https://x/a.pl'));
    expect(replayKey('GET', 'https://x/a.pl?lang=cz')).not.toBe(
      replayKey('GET', 'https://x/a.pl?lang=en')
    );
  });
});

describe('createReplayFetch', () => {
  const dir = dump([
    {
      file: 'studium.cz.html',
      path: '/auth/student/studium.pl?studium=7;lang=cz',
      body: '<p>cz</p>',
    },
    {
      file: 'rozvrh.json',
      path: '/auth/katalog/rozvrhy_view.pl?lang=cz',
      method: 'POST',
      body: '{"a":1}',
    },
  ]);

  it('reads the host from the dump’s index', () => {
    expect(createReplayFetch(dir).host).toBe('is.example.cz');
  });

  it('serves a page by path and query, with its status and content type', async () => {
    const replay = createReplayFetch(dir);
    const res = await replay.fetch(
      'https://is.example.cz/auth/student/studium.pl?lang=cz;studium=7'
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('<p>cz</p>');
    expect(res.headers.get('content-type')).toContain('text/html');
  });

  it('serves a POST page whatever the body, and only for POST', async () => {
    const replay = createReplayFetch(dir);
    const url = 'https://is.example.cz/auth/katalog/rozvrhy_view.pl?lang=cz';
    expect(await (await replay.fetch(url, { method: 'POST', body: 'x=1' })).json()).toEqual({
      a: 1,
    });
    expect((await replay.fetch(url)).status).toBe(404);
  });

  // The app builds IS URLs on its own base host until the runtime school lands
  // (spec 2026-12-01 §1), so a dump is served for the hosts the caller names too.
  it('serves the hosts named in alsoServe, and no other', async () => {
    const replay = createReplayFetch(dir, { alsoServe: ['is.mendelu.cz'] });
    const path = '/auth/student/studium.pl?studium=7;lang=cz';
    expect((await replay.fetch(`https://is.mendelu.cz${path}`)).status).toBe(200);
    expect((await replay.fetch(`https://evil.example${path}`)).status).toBe(404);
  });

  it('never reaches the network: an unknown URL is a 404 and is recorded as a miss', async () => {
    const replay = createReplayFetch(dir);
    const res = await replay.fetch('https://cdn.jsdelivr.net/gh/x/y.json');
    expect(res.status).toBe(404);
    await replay.fetch('https://is.example.cz/auth/nope.pl?lang=en;b=1');
    expect(replay.misses()).toEqual([
      'GET cdn.jsdelivr.net/gh/x/y.json',
      'GET is.example.cz/auth/nope.pl?b=1;lang=en',
    ]);
  });

  // IS fills omitted params with the student's defaults (current study and
  // period, Czech), and the dump spelled them out.
  it('answers a request with params left out from the page that adds the fewest', async () => {
    const d = dump([
      {
        file: 'list.cz.html',
        path: '/auth/student/list.pl?studium=7;obdobi=3;lang=cz',
        body: 'list',
      },
      {
        file: 'list-test.cz.html',
        path: '/auth/student/list.pl?studium=7;obdobi=3;predmet=5;test=1;lang=cz',
        body: 't',
      },
      { file: 'studium.cz.html', path: '/auth/student/studium.pl?lang=cz', body: 'default' },
      { file: 'studium7.en.html', path: '/auth/student/studium.pl?studium=7;lang=en', body: 'en' },
    ]);
    const replay = createReplayFetch(d);
    expect(
      await (await replay.fetch('https://is.example.cz/auth/student/list.pl?lang=cz')).text()
    ).toBe('list');
    expect(await (await replay.fetch('https://is.example.cz/auth/student/studium.pl')).text()).toBe(
      'default'
    );
    expect(replay.defaulted()).toEqual([
      'GET /auth/student/list.pl?lang=cz -> list.cz.html',
      'GET /auth/student/studium.pl -> studium.cz.html',
    ]);
  });

  it('does not guess between two equally close pages', async () => {
    const d = dump([
      { file: 'a.html', path: '/p.pl?x=1;lang=cz', body: 'a' },
      { file: 'b.html', path: '/p.pl?y=1;lang=cz', body: 'b' },
    ]);
    const replay = createReplayFetch(d);
    expect((await replay.fetch('https://is.example.cz/p.pl?lang=cz')).status).toBe(404);
    expect(replay.misses()).toEqual(['GET is.example.cz/p.pl?lang=cz']);
  });

  it('answers with the status and content type the index records, not ones it infers', async () => {
    const d = dump([
      {
        file: 'gone.html',
        path: '/auth/gone.pl',
        body: 'x',
        status: 500,
        type: 'text/plain; charset=ISO-8859-2',
      },
    ]);
    const res = await createReplayFetch(d).fetch('https://is.example.cz/auth/gone.pl');
    expect(res.status).toBe(500);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=ISO-8859-2');
  });

  // The repo is public: a page in a dump folder that index.json leaves out is
  // never replayed, so nothing would notice it was never cleaned.
  it('refuses a dump folder holding a file index.json does not list', () => {
    const d = dump([{ file: 'a.html', path: '/a.pl', body: 'a' }]);
    writeFileSync(join(d, 'ANONYMISATION.md'), '# record');
    expect(() => createReplayFetch(d)).not.toThrow();
    writeFileSync(join(d, 'kontrola.cz.html'), '<p>unlisted</p>');
    expect(() => createReplayFetch(d)).toThrow(/kontrola\.cz\.html/);
  });

  it('refuses a dump with two pages for one request', () => {
    const d = dump([
      { file: 'a.html', path: '/p.pl?a=1;lang=cz', body: 'a' },
      { file: 'b.html', path: '/p.pl?lang=cz&a=1', body: 'b' },
    ]);
    expect(() => createReplayFetch(d)).toThrow(/a\.html.*b\.html|b\.html.*a\.html/);
  });

  it('lists the files it served', async () => {
    const replay = createReplayFetch(dir);
    await replay.fetch('https://is.example.cz/auth/student/studium.pl?studium=7;lang=cz');
    expect(replay.served()).toEqual(['studium.cz.html']);
  });
});
