/** Gzips text to base64 for the RPC. Null where the WebView has no CompressionStream. */
export async function gzipBase64(text: string): Promise<{ base64: string; bytes: number } | null> {
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  // Chunked: String.fromCharCode(...bigArray) overflows the call stack.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return { base64: btoa(binary), bytes: bytes.length };
}

/** More than any IS page; a sent page that inflates past it is not shown. */
export const MAX_PAGE_TEXT_BYTES = 10 * 1024 * 1024;

/**
 * The other way, for the admin console. The RPC caps only the compressed bytes
 * and anyone can call it, so a small gzip could inflate to gigabytes: this
 * stops reading at `limit` and gives null. Null too when the bytes are not gzip.
 */
export async function gunzipText(
  bytes: Uint8Array<ArrayBuffer>,
  limit: number = MAX_PAGE_TEXT_BYTES
): Promise<string | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
    .getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return new TextDecoder().decode(out);
}
