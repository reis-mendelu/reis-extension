/**
 * The part of a built extension manifest that decides whether an update
 * reaches existing installs silently (spec 2026-12-01 §2, "CI check").
 *
 * Chrome compares the hosts an update asks for with the ones already granted.
 * A new host in `host_permissions` OR in a static content script's `matches`
 * disables reIS on update for every default Web Store install until the student
 * accepts it; a new API permission with a warning does the same; Firefox (MV2)
 * holds the update behind a prompt instead (research, 2026-11-14:
 * ~/Documents/reis/research/chrome-permission-update.md). v5.7.0 did exactly
 * that with sklubpixie.cz. Optional permissions are not part of the comparison:
 * adding them disables nothing.
 */
export interface PermissionSurface {
  /** Required host match patterns (MV3 `host_permissions`; the hosts in MV2 `permissions`). */
  hosts: string[];
  /** Every static `content_scripts[].matches` pattern. */
  matches: string[];
  /** Required API permissions (MV3 `permissions`; the non-hosts in MV2 `permissions`). */
  api: string[];
}

/**
 * API permissions that may be added without disabling or holding the update,
 * because neither browser shows a warning for them. Each needs its source.
 */
export const WARNING_FREE: Record<string, string> = {
  // Lab, 2026-11-14 (chrome-permission-update.md, "update to 5.7.3"): optional
  // hosts plus `scripting` updated a Web Store install silently.
  scripting:
    'no warning: https://developer.chrome.com/docs/extensions/reference/permissions-list ; not in Firefox’s prompt list: https://support.mozilla.org/kb/permission-request-messages-firefox-extensions ; lab 2026-11-14: update stayed enabled',
  // Lab, 2026-12-01 (UIS PR 4, Chrome for Testing 156): v5.8.1 to the PR 4
  // build, packed install, stayed enabled with `disable_reasons: []`.
  activeTab:
    'no warning: https://developer.chrome.com/docs/extensions/reference/permissions-list ; not in Firefox’s prompt list: https://support.mozilla.org/kb/permission-request-messages-firefox-extensions ; lab 2026-12-01: update stayed enabled',
};

type Manifest = {
  manifest_version?: number;
  permissions?: unknown;
  optional_permissions?: unknown;
  optional_host_permissions?: unknown;
  host_permissions?: unknown;
  content_scripts?: unknown;
};

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const sorted = (xs: Iterable<string>) => [...new Set(xs)].sort();
const isHostPattern = (p: string) => p === '<all_urls>' || p.includes('://');

export function surfaceOf(manifest: Manifest): PermissionSurface {
  const permissions = strings(manifest.permissions);
  const scripts = Array.isArray(manifest.content_scripts) ? manifest.content_scripts : [];
  const matches = scripts.flatMap((s) => strings((s as { matches?: unknown }).matches));
  return manifest.manifest_version === 2
    ? {
        hosts: sorted(permissions.filter(isHostPattern)),
        matches: sorted(matches),
        api: sorted(permissions.filter((p) => !isHostPattern(p))),
      }
    : {
        hosts: sorted(strings(manifest.host_permissions)),
        matches: sorted(matches),
        api: sorted(permissions),
      };
}

/** What the built manifest changes that would disable or hold an update; empty when nothing. */
export function comparePermissions(
  baseline: PermissionSurface,
  built: PermissionSurface
): string[] {
  const problems: string[] = [];
  const diff = (label: string, was: string[], now: string[]) => {
    for (const p of now.filter((x) => !was.includes(x))) problems.push(`${label} added: ${p}`);
    for (const p of was.filter((x) => !now.includes(x))) problems.push(`${label} removed: ${p}`);
  };
  diff('required host', baseline.hosts, built.hosts);
  diff('static content-script match', baseline.matches, built.matches);
  for (const p of built.api.filter(
    (x) => !baseline.api.includes(x) && !Object.hasOwn(WARNING_FREE, x)
  ))
    problems.push(`API permission added without a warning-free source in WARNING_FREE: ${p}`);
  return problems;
}

/**
 * The hosts in `wanted` that the build does not declare as optional (MV3
 * `optional_host_permissions`, MV2 `optional_permissions`). The popup can
 * request only what the manifest declares: a missing school host makes
 * `permissions.request` throw, and reIS never starts at that school.
 */
export function missingOptionalHosts(manifest: Manifest, wanted: readonly string[]): string[] {
  const declared = strings(
    manifest.manifest_version === 2
      ? manifest.optional_permissions
      : manifest.optional_host_permissions
  );
  return wanted.filter((h) => !declared.includes(h));
}
