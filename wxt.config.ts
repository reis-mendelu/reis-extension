import { defineConfig } from 'wxt';
import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import { SNAPSHOT_FILENAMES } from './scripts/stripDevRealData.mjs';
import { pdfjsLegacyAliases } from './scripts/pdfjsLegacyAlias';
import {
  IS_HOST,
  SCHOOL,
  isHostSwapped,
  isHostSwapPlugin,
  swapManifest,
} from './scripts/isHostSwap';
import { SCHOOL_PROFILES } from './src/utils/schoolProfiles';
import { OPTIONAL_SCHOOL_IDS, originPattern } from './src/utils/schoolPermissions';

// The other UIS schools' IS hosts (spec 2026-12-01, Q12). OPTIONAL, granted
// from the toolbar popup: a new REQUIRED host disables every existing Chrome
// install on update until the student accepts (lab 2026-11-14). A per-school
// build's own host is required already (scripts/isHostSwap.ts), so it is left out.
const otherSchoolHosts = OPTIONAL_SCHOOL_IDS.map((id) => SCHOOL_PROFILES[id].host).filter(
  (host) => host !== IS_HOST
);

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  // A prototype for another school builds next to the real one, never over it.
  ...(isHostSwapped && { outDir: `.output/${IS_HOST}` }),
  modules: ['@wxt-dev/module-react'],
  hooks: {
    // Never ship the localhost real-data snapshot in a production build.
    // It stays packed in dev (chrome-mv3-dev) so the unpacked extension can
    // fetch it, but is stripped from production output.
    'build:publicAssets'(wxt, files) {
      if (wxt.config.mode === 'production') {
        // Both local snapshots, not just the first one: `sanitise:snapshot`
        // writes preview-data.json into the same publication directory, and
        // it used to ride straight into the zip.
        for (const filename of SNAPSHOT_FILENAMES) {
          const i = files.findIndex((f) => f.relativeDest === filename);
          if (i !== -1) files.splice(i, 1);
        }
      }
    },
    // Strip the MV3-only OSM tile-identity keys from the MV2 (Firefox) build.
    //
    // This is done HERE rather than by making `manifest` a function of
    // `manifestVersion`, because scripts/assert-manifest-version-matches.mjs
    // reads the version straight out of the manifest object literal below with
    // a regex. A function manifest is unreadable to it and it fails closed —
    // correctly — which is what blocked the v5.2.2 tag. Keep it a plain object.
    //
    // That regex matches the FIRST occurrence in the file, comments included,
    // so do not write the manifest key followed by an open brace in prose
    // anywhere above the real one: it silently captures the comment instead and
    // the release fails with "Could not find manifest.version". Learned the
    // hard way, twice, in one release.
    'build:manifestGenerated'(wxt, manifest) {
      // A per-school build (until the spec's PR 8 removes it) is one school's
      // listing: it keeps the manifest it always had, without the other
      // schools, the permissions that switch them on, or the popup for it.
      if (isHostSwapped) {
        delete manifest.optional_host_permissions;
        manifest.permissions = manifest.permissions?.filter(
          (p: string) => p !== 'scripting' && p !== 'activeTab'
        );
        for (const war of manifest.web_accessible_resources ?? []) {
          if (typeof war === 'object') war.matches = ['https://is.mendelu.cz/*'];
        }
        const action = manifest.action ?? manifest.browser_action;
        if (action) action.default_popup = 'main.html';
        swapManifest(manifest);
      }
      if (wxt.config.manifestVersion === 3) return;
      delete manifest.declarative_net_request;
      const osmTiles = 'https://tile.openstreetmap.org/*';
      const dropped = ['declarativeNetRequestWithHostAccess', osmTiles];
      // MV2 has no declarativeNetRequest at all, so the permission would be an
      // unknown string in front of an AMO reviewer. WXT folds host_permissions
      // into permissions for MV2, so filter both.
      if (manifest.permissions)
        manifest.permissions = manifest.permissions.filter((p: string) => !dropped.includes(p));
      if (manifest.host_permissions)
        manifest.host_permissions = manifest.host_permissions.filter(
          (p: string) => !dropped.includes(p)
        );
      // MV2 has no `optional_host_permissions` and WXT drops it, so the other
      // schools' hosts go where MV2 keeps optional hosts.
      if (!isHostSwapped) {
        manifest.optional_permissions = [
          ...(manifest.optional_permissions ?? []),
          ...otherSchoolHosts.map(originPattern),
        ];
      }
      delete manifest.optional_host_permissions;
      // The rest is for the map's tiles, which a school without it never loads.
      if (!SCHOOL.features.campusMap) return;
      // Firefox's half of the tile identity instead: a blocking webRequest
      // listener in the background page (src/utils/osmTileIdentity.ts). Neither
      // webRequest permission carries an install warning. The tile host does,
      // so it is OPTIONAL: required, it would hold every Firefox install's
      // update behind a permission prompt. The student grants it with one
      // click on the map's banner (src/utils/osmTileAccess.ts).
      manifest.permissions = [...(manifest.permissions ?? []), 'webRequest', 'webRequestBlocking'];
      manifest.optional_permissions = [...(manifest.optional_permissions ?? []), osmTiles];
    },
  },
  webExt: {
    disabled: process.env.WXT_RUNNER_DISABLED === 'true',
  },
  manifest: {
    name: 'reIS',
    version: '5.8.1',
    description: 'Modernizovaný reIS rozšířený pro IS Mendelu',
    icons: {
      16: 'reIS_logo_16.png',
      48: 'reIS_logo_48.png',
      128: 'reIS_logo_128.png',
    },
    // `declarativeNetRequestWithHostAccess`, not plain `declarativeNetRequest`:
    // it can only act where a host permission already exists, which is the
    // whole of what the OSM rule below needs and reads far better in a store
    // review than blanket request-blocking would.
    //
    // MV3 only — the Firefox build is MV2 and the hook above strips it.
    //
    // `scripting` registers the content script at a school the student switched
    // reIS on for (src/background/schoolScripts.ts); `activeTab` lets the popup
    // read the tab in front to preselect the school. Neither has an install
    // warning, so neither disables reIS on update (scripts/lib/manifestPermissions.ts).
    permissions: [
      'storage',
      'unlimitedStorage',
      'alarms',
      'declarativeNetRequestWithHostAccess',
      'scripting',
      'activeTab',
    ],
    // The campus map's basemap comes from OpenStreetMap, whose tile usage
    // policy blocks traffic it cannot attribute to a named app — and the block
    // is silent: every tile returns a 403 "not following the tile usage policy"
    // image, so the map becomes a wall of error tiles.
    //
    // The native shell already solves this by appending a name + contact URL to
    // the WebView User-Agent (capacitor.config.ts), which is why the map works
    // on a phone but not in the extension. The extension serves the app from a
    // `chrome-extension://` iframe: browsers strip an extension origin from
    // `Referer`, and `User-Agent` is a forbidden header for page JS, so its tile
    // requests arrived anonymous. A declarativeNetRequest rule is the only lever
    // an extension has, and it appends the SAME identifier the native shell
    // sends so OSM sees one reIS, not two.
    //
    // Known, accepted limitation: a STATIC rule cannot be scoped to "requests
    // reIS itself made", because the extension id is not knowable when the file
    // is written. So any other site in the same browser that loads OSM tiles
    // also gets `reIS/5` appended — their own Referer still identifies them, but
    // reIS's name rides along on traffic that is not ours. Measured alternative
    // if that ever matters: registering the rule DYNAMICALLY from the background
    // worker with `initiatorDomains: [chrome.runtime.id]` does scope it exactly
    // (verified with testMatchOutcome — our origin matches, other sites and
    // other extensions do not). It is not used here because a dynamic rule only
    // exists once the worker has run, and a static one is live from install.
    declarative_net_request: {
      rule_resources: [
        { id: 'osm-tile-identity', enabled: true, path: 'osm-tile-identity.rules.json' },
      ],
    },
    host_permissions: [
      'https://is.mendelu.cz/*',
      // Not for fetching — tiles are plain <img> loads and need no permission.
      // This is what makes the modifyHeaders rule above legal; without it the
      // rule is silently ignored.
      'https://tile.openstreetmap.org/*',
      'https://raw.githubusercontent.com/reis-mendelu/reis-data/*',
      'https://cdn.jsdelivr.net/gh/reis-mendelu/reis-data@main/*',
      'https://skm.mendelu.cz/*',
      // S-klub Pixie's daily menu (api/sklubMenu.ts), read through the
      // background fetch like SKM's. New in this release, so Chrome and Firefox
      // ask existing installs to approve it on update.
      'https://sklubpixie.cz/*',
      'https://mendelu.cz/*',
      'https://zvbpgkmnrqyprtkyxkwn.supabase.co/*',
      'https://hei.api.uni-foundation.eu/*',
      'https://photon.komoot.io/*',
    ],
    // WXT moves these into `optional_permissions` for Firefox's MV2 build.
    optional_host_permissions: otherSchoolHosts.map(originPattern),
    action: {
      // Its own small page (src/entrypoints/popup), not the app: main.html in a
      // popup rendered as an empty square.
      default_popup: 'popup.html',
    },
    browser_specific_settings: {
      gecko: {
        id: 'reis-extension@mendelu.cz',
        strict_min_version: '140.0',
        // Firefox 140+ turns this into consent, enforced at runtime by
        // src/utils/firefoxDataConsent.ts. Nothing is REQUIRED to use reIS.
        // Optional, and only ever sent once granted:
        //  - technicalAndInteraction: the daily install count, feature
        //    counters, the society post and map-event view/click counters,
        //    NPS rating, and a report's error log. Firefox shows it as a
        //    toggle at install and in about:addons.
        //  - personalCommunications: the text of a report (Nahlásit chybu).
        //  - personallyIdentifyingInfo: the optional contact email on it.
        //  - websiteContent: a screenshot attached to it.
        // The last three are asked for when the student presses Odeslat.
        data_collection_permissions: {
          required: ['none'],
          optional: [
            'technicalAndInteraction',
            'personalCommunications',
            'personallyIdentifyingInfo',
            'websiteContent',
          ],
        },
      },
      gecko_android: {
        strict_min_version: '140.0',
      },
    },
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'self'",
    },
    web_accessible_resources: [
      {
        resources: [
          'main.html',
          'assets/*',
          'reIS_logo_16.png',
          'reIS_logo_48.png',
          'reIS_logo_128.png',
          'reIS_logo.svg',
          'fonts/*',
        ],
        // Not a permission (Chrome builds no PermissionSet from it), so the
        // other schools' hosts here cannot disable reIS on update.
        matches: ['https://is.mendelu.cz/*', ...otherSchoolHosts.map(originPattern)],
      },
    ],
  },
  vite: () => ({
    plugins: [tailwindcss(), isHostSwapPlugin()],
    resolve: {
      alias: [{ find: '@', replacement: path.resolve(__dirname, './src') }, ...pdfjsLegacyAliases],
    },
  }),
});
