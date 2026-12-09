/**
 * Signs a live bundle zip: `tsx scripts/live-bundle/sign-bundle.ts <zip> <out-prefix>`.
 * Writes <out-prefix>.zip.enc (what is uploaded) and <out-prefix>.json
 * ({ sessionKey, checksum }, what the pointer row carries).
 *
 * The private key comes from LIVE_BUNDLE_SIGNING_KEY (the release secret) or,
 * for a local test, LIVE_BUNDLE_SIGNING_KEY_FILE. `--keygen <dir>` makes a new
 * pair there instead: once, offline, by Dominik (see the design record).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeSigningKeys, signBundle } from './signBundle';

const [first, second] = process.argv.slice(2);

if (first === '--keygen') {
  if (!second) throw new Error('usage: sign-bundle.ts --keygen <dir>');
  mkdirSync(second, { recursive: true });
  const keys = makeSigningKeys();
  writeFileSync(join(second, 'live-bundle-public.pem'), keys.publicKey);
  writeFileSync(join(second, 'live-bundle-private.pem'), keys.privateKey, { mode: 0o600 });
  console.log(`keys written to ${second}`);
} else {
  if (!first || !second) throw new Error('usage: sign-bundle.ts <zip> <out-prefix>');
  const keyFile = process.env.LIVE_BUNDLE_SIGNING_KEY_FILE;
  const privateKey =
    process.env.LIVE_BUNDLE_SIGNING_KEY ?? (keyFile ? readFileSync(keyFile, 'utf8') : '');
  if (!privateKey) throw new Error('LIVE_BUNDLE_SIGNING_KEY is not set');
  const signed = signBundle(readFileSync(first), privateKey);
  writeFileSync(`${second}.zip.enc`, signed.encrypted);
  writeFileSync(
    `${second}.json`,
    JSON.stringify({ sessionKey: signed.sessionKey, checksum: signed.checksum }, null, 2)
  );
  console.log(`signed ${first} -> ${second}.zip.enc, ${second}.json`);
}
