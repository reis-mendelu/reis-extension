import {
  constants,
  createCipheriv,
  createHash,
  generateKeyPairSync,
  privateEncrypt,
  randomBytes,
} from 'node:crypto';

/**
 * Signs and encrypts a live bundle (a zip of dist-capacitor) the way
 * @capgo/capacitor-updater 8.x with `publicKey` set accepts it ("Encryption
 * V2"). Design: docs/superpowers/specs/2026-12-09-live-updates-design.md.
 *
 * What the plugin does on the phone, and so what this must produce
 * (android/.../CryptoCipher.java, ios/.../CryptoCipher.swift):
 * - `sessionKey` = base64(IV) ":" base64(RSA-PKCS#1 v1.5 with the PRIVATE key
 *   of a 16-byte AES key). The phone recovers the AES key with the public key.
 * - the zip encrypted with AES-128-CBC, PKCS#7 padding, that key and IV.
 * - `checksum` = hex of RSA-PKCS#1 v1.5 with the PRIVATE key of the raw
 *   32-byte SHA-256 of the plain zip. The phone refuses a full-zip download
 *   without one, and refuses the zip when its SHA-256 differs.
 *
 * Only the private key can make a checksum the public key opens, so only the
 * holder of the key can put a bundle on a phone. The AES layer hides nothing
 * (the key that opens it is public); the signature is what matters.
 *
 * v9 of the plugin changes the checksum format (it also covers the encrypted
 * bytes): moving to Capacitor 9 means changing this file, and
 * crossCheckPlugin.sh will say so.
 */

export interface SignedBundle {
  /** The encrypted zip: what is uploaded and downloaded. */
  encrypted: Buffer;
  /** Passed to the plugin's download() as `sessionKey`. */
  sessionKey: string;
  /** Passed to the plugin's download() as `checksum`. */
  checksum: string;
}

const rsaSign = (privateKeyPem: string, data: Buffer) =>
  privateEncrypt({ key: privateKeyPem, padding: constants.RSA_PKCS1_PADDING }, data);

export function signBundle(zip: Buffer, privateKeyPem: string): SignedBundle {
  const aesKey = randomBytes(16);
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-128-cbc', aesKey, iv);
  const encrypted = Buffer.concat([cipher.update(zip), cipher.final()]);
  const sha256 = createHash('sha256').update(zip).digest();
  return {
    encrypted,
    sessionKey: `${iv.toString('base64')}:${rsaSign(privateKeyPem, aesKey).toString('base64')}`,
    checksum: rsaSign(privateKeyPem, sha256).toString('hex'),
  };
}

/**
 * A new RSA-2048 key pair. The public key, PKCS#1 PEM, goes into
 * capacitor.config.ts (the plugin reads only that form); the private key goes
 * into the release secret and a copy kept off GitHub. Made once, offline.
 */
export function makeSigningKeys(): { publicKey: string; privateKey: string } {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'pkcs1', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}
