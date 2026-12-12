import {
  constants,
  createDecipheriv,
  createHash,
  generateKeyPairSync,
  publicDecrypt,
} from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { makeSigningKeys, signBundle } from '../signBundle';

/**
 * The live bundle has to be accepted by @capgo/capacitor-updater 8.x with
 * `publicKey` set (Encryption V2). These tests decrypt the way the plugin does
 * (android/.../CryptoCipher.java: RSA/ECB/PKCS1Padding with the PUBLIC key,
 * then AES/CBC/PKCS5Padding), so a format slip fails here and not on a phone.
 * scripts/live-bundle/crossCheckPlugin.sh runs the plugin's own Java against it.
 */
const keys = makeSigningKeys();
const zip = Buffer.from('PK\u0003\u0004 not really a zip, but bytes are bytes');

function pluginDecrypt(signed: ReturnType<typeof signBundle>, publicKeyPem: string) {
  const [ivB64, keyB64] = signed.sessionKey.split(':');
  const aesKey = publicDecrypt(
    { key: publicKeyPem, padding: constants.RSA_PKCS1_PADDING },
    Buffer.from(keyB64!, 'base64')
  );
  const decipher = createDecipheriv('aes-128-cbc', aesKey, Buffer.from(ivB64!, 'base64'));
  const plain = Buffer.concat([decipher.update(signed.encrypted), decipher.final()]);
  const expected = publicDecrypt(
    { key: publicKeyPem, padding: constants.RSA_PKCS1_PADDING },
    Buffer.from(signed.checksum, 'hex')
  ).toString('hex');
  return { plain, expected, actual: createHash('sha256').update(plain).digest('hex') };
}

describe('signBundle', () => {
  it('makes a key pair in the format the plugin reads (PKCS#1 RSA-2048 public key)', () => {
    expect(keys.publicKey.startsWith('-----BEGIN RSA PUBLIC KEY-----')).toBe(true);
    expect(keys.privateKey).toContain('PRIVATE KEY-----');
  });

  it('round-trips: the plugin gets the zip back and its SHA-256 matches the signed checksum', () => {
    const signed = signBundle(zip, keys.privateKey);
    const { plain, expected, actual } = pluginDecrypt(signed, keys.publicKey);
    expect(plain.equals(zip)).toBe(true);
    expect(actual).toBe(expected);
  });

  it('sends the checksum as hex of a 256-byte RSA block, which is what the plugin requires', () => {
    const signed = signBundle(zip, keys.privateKey);
    expect(signed.checksum).toMatch(/^[0-9a-f]{512}$/);
    expect(signed.sessionKey).toMatch(/^[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/);
  });

  it('uses a fresh AES key and IV for every bundle', () => {
    const a = signBundle(zip, keys.privateKey);
    const b = signBundle(zip, keys.privateKey);
    expect(a.sessionKey).not.toBe(b.sessionKey);
    expect(a.encrypted.equals(b.encrypted)).toBe(false);
  });

  it('cannot be verified with another key: a bundle signed elsewhere is refused', () => {
    const other = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'pkcs1', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const forged = signBundle(zip, other.privateKey);
    expect(() => pluginDecrypt(forged, keys.publicKey)).toThrow();
  });

  it('a swapped zip no longer matches the signed checksum', () => {
    const signed = signBundle(zip, keys.privateKey);
    const swapped = signBundle(Buffer.from('a different bundle'), keys.privateKey);
    const { expected } = pluginDecrypt(signed, keys.publicKey);
    const { actual } = pluginDecrypt({ ...swapped, checksum: signed.checksum }, keys.publicKey);
    expect(actual).not.toBe(expected);
  });
});
