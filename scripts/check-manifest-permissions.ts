import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  comparePermissions,
  missingOptionalHosts,
  surfaceOf,
  type PermissionSurface,
} from './lib/manifestPermissions';
import { SCHOOL_PROFILES } from '../src/utils/schoolProfiles';
import { OPTIONAL_SCHOOL_IDS, originPattern } from '../src/utils/schoolPermissions';

/**
 * `npm run check:manifest` — after `wxt build` and `wxt build --browser firefox`.
 *
 * Compares the permissions of the built extension with the last release's,
 * kept in scripts/manifest-baseline.json, and fails on any change that would
 * disable reIS for existing Chrome installs or hold its Firefox update (see
 * scripts/lib/manifestPermissions.ts). Runs in CI's "Build web preview" job.
 *
 * `--write` records the current build as the baseline. Run it only when a
 * release changes required permissions on purpose, in that PR, and say in the
 * PR that every default Web Store install will be disabled until the student
 * accepts. That is the one reason to touch the baseline.
 */
const BASELINE = resolve(process.cwd(), 'scripts/manifest-baseline.json');
const BUILDS = ['chrome-mv3', 'firefox-mv2'] as const;

type Baseline = { release: string } & Record<(typeof BUILDS)[number], PermissionSurface>;

function built(build: string): Record<string, unknown> {
  const path = resolve(process.cwd(), '.output', build, 'manifest.json');
  if (!existsSync(path)) {
    process.stderr.write(`check:manifest: ${path} is missing. Build the extension first:\n`);
    process.stderr.write('  npx wxt build && npx wxt build --browser firefox\n');
    process.exit(2);
  }
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

if (process.argv.includes('--write')) {
  const chrome = built('chrome-mv3');
  const baseline: Baseline = {
    release: `v${String(chrome.version)}`,
    'chrome-mv3': surfaceOf(chrome),
    'firefox-mv2': surfaceOf(built('firefox-mv2')),
  };
  writeFileSync(BASELINE, JSON.stringify(baseline, null, 2) + '\n');
  process.stdout.write(`check:manifest: baseline written from the ${baseline.release} build\n`);
} else {
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')) as Baseline;
  const schoolHosts = OPTIONAL_SCHOOL_IDS.map((id) => originPattern(SCHOOL_PROFILES[id].host));
  let failed = false;
  for (const build of BUILDS) {
    const manifest = built(build);
    const problems = comparePermissions(baseline[build], surfaceOf(manifest));
    for (const p of problems) process.stderr.write(`check:manifest: ${build}: ${p}\n`);
    failed ||= problems.length > 0;
    // Not a baseline difference: without these the popup cannot switch reIS on.
    const missing = missingOptionalHosts(manifest, schoolHosts);
    for (const h of missing) {
      process.stderr.write(`check:manifest: ${build}: school host not optional: ${h}\n`);
    }
    if (missing.length > 0) process.exit(1);
  }
  if (failed) {
    process.stderr.write(
      `\nThe extension's required permissions differ from ${baseline.release} (scripts/manifest-baseline.json).\n` +
        'A new required host or static match disables reIS for every default Chrome Web Store install\n' +
        'until the student accepts it, and holds the Firefox update. Use optional_host_permissions\n' +
        '(Firefox: optional_permissions) and register the content script at runtime instead.\n'
    );
    process.exit(1);
  }
  process.stdout.write(`check:manifest: PASS, same required permissions as ${baseline.release}\n`);
}
