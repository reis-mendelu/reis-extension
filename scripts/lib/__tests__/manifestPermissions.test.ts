import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  WARNING_FREE,
  comparePermissions,
  missingOptionalHosts,
  surfaceOf,
} from '../manifestPermissions';

const mv3 = (over: Record<string, unknown> = {}) => ({
  manifest_version: 3,
  permissions: ['storage', 'alarms'],
  optional_host_permissions: ['https://is.czu.cz/*'],
  host_permissions: ['https://is.mendelu.cz/*', 'https://cdn.example/*'],
  content_scripts: [{ matches: ['https://is.mendelu.cz/auth/*'], js: ['c.js'] }],
  ...over,
});

const real = (tag: string, build: string) =>
  JSON.parse(
    readFileSync(join(__dirname, 'fixtures', 'manifests', `${tag}.${build}.json`), 'utf8')
  ) as Record<string, unknown>;

describe('surfaceOf', () => {
  it('reads required hosts, static matches and API permissions of an MV3 manifest', () => {
    expect(surfaceOf(mv3())).toEqual({
      hosts: ['https://cdn.example/*', 'https://is.mendelu.cz/*'],
      matches: ['https://is.mendelu.cz/auth/*'],
      api: ['alarms', 'storage'],
    });
  });

  // WXT folds host_permissions into permissions for Firefox's MV2 build.
  it('splits an MV2 permissions list into hosts and API permissions', () => {
    const mv2 = {
      manifest_version: 2,
      permissions: ['storage', 'https://is.mendelu.cz/*', '<all_urls>', 'webRequest'],
      optional_permissions: ['https://tile.openstreetmap.org/*'],
      content_scripts: [{ matches: ['https://is.mendelu.cz/auth/*'] }],
    };
    expect(surfaceOf(mv2)).toEqual({
      hosts: ['<all_urls>', 'https://is.mendelu.cz/*'],
      matches: ['https://is.mendelu.cz/auth/*'],
      api: ['storage', 'webRequest'],
    });
  });
});

describe('comparePermissions', () => {
  const base = surfaceOf(mv3());

  it('passes an unchanged manifest, and ignores optional permissions', () => {
    const built = mv3({
      optional_host_permissions: ['https://is.czu.cz/*', 'https://insis.vse.cz/*'],
    });
    expect(comparePermissions(base, surfaceOf(built))).toEqual([]);
  });

  it('fails a new required host: Chrome disables reIS for every Web Store install', () => {
    const built = mv3({
      host_permissions: ['https://is.mendelu.cz/*', 'https://cdn.example/*', 'https://is.czu.cz/*'],
    });
    expect(comparePermissions(base, surfaceOf(built)).join('\n')).toMatch(
      /added.*https:\/\/is\.czu\.cz\/\*/
    );
  });

  it('fails a removed required host too, so the baseline moves only on purpose', () => {
    const built = mv3({ host_permissions: ['https://is.mendelu.cz/*'] });
    expect(comparePermissions(base, surfaceOf(built)).join('\n')).toMatch(/removed.*cdn\.example/);
  });

  it('fails a new static content-script match', () => {
    const built = mv3({
      content_scripts: [{ matches: ['https://is.mendelu.cz/auth/*', 'https://is.czu.cz/auth/*'] }],
    });
    expect(comparePermissions(base, surfaceOf(built)).join('\n')).toMatch(
      /content-script.*is\.czu\.cz/
    );
  });

  it('lets permissions grow by a warning-free entry only', () => {
    const ok = mv3({ permissions: ['storage', 'alarms', 'scripting', 'activeTab'] });
    expect(comparePermissions(base, surfaceOf(ok))).toEqual([]);
    const bad = mv3({ permissions: ['storage', 'alarms', 'tabs'] });
    expect(comparePermissions(base, surfaceOf(bad)).join('\n')).toMatch(/tabs/);
  });

  it('cites a source for every allowlisted permission', () => {
    for (const [name, source] of Object.entries(WARNING_FREE)) {
      expect(source, name).toMatch(/https:\/\//);
    }
  });

  // The regression this check exists for: v5.7.0 put sklubpixie.cz into the
  // required hosts, which disables an update for default Web Store installs
  // (research/chrome-permission-update.md). These are the real built manifests.
  it.each(['chrome-mv3', 'firefox-mv2'])(
    'would have failed v5.7.0 (%s) on sklubpixie.cz',
    (build) => {
      const problems = comparePermissions(
        surfaceOf(real('v5.6.0', build)),
        surfaceOf(real('v5.7.0', build))
      );
      expect(problems.join('\n')).toContain('https://sklubpixie.cz/*');
    }
  );
});

describe('missingOptionalHosts', () => {
  const wanted = ['https://is.czu.cz/*', 'https://insis.vse.cz/*'];

  it('finds a school host the build does not offer, which permissions.request would refuse', () => {
    expect(missingOptionalHosts(mv3(), wanted)).toEqual(['https://insis.vse.cz/*']);
  });

  // WXT drops optional_host_permissions from Firefox's MV2 build; wxt.config.ts
  // moves the hosts into optional_permissions.
  it('reads MV2 optional_permissions', () => {
    const mv2 = {
      manifest_version: 2,
      optional_permissions: [...wanted, 'https://tile.example/*'],
    };
    expect(missingOptionalHosts(mv2, wanted)).toEqual([]);
    expect(missingOptionalHosts({ manifest_version: 2 }, wanted)).toEqual(wanted);
  });
});
