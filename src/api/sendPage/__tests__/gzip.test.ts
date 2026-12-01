import { describe, it, expect } from 'vitest';
import { gunzipText, gzipBase64 } from '../gzip';

const bytes = (b64: string) => {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

describe('gzip', () => {
  it('round-trips a page', async () => {
    const gz = await gzipBase64('<p>Předmět</p>');
    expect(await gunzipText(bytes(gz!.base64))).toBe('<p>Předmět</p>');
  });

  it('stops reading a page that inflates past the limit (a gzip bomb from the anon RPC)', async () => {
    const gz = await gzipBase64('a'.repeat(100_000));
    expect(gz!.bytes).toBeLessThan(1000);
    expect(await gunzipText(bytes(gz!.base64), 50_000)).toBeNull();
  });

  it('bytes that are not gzip are no page', async () => {
    expect(await gunzipText(bytes(btoa('<html>')))).toBeNull();
  });
});
