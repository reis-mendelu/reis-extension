/** Gzips text to base64 for the RPC. Null where the WebView has no CompressionStream. */
export async function gzipBase64(text: string): Promise<{ base64: string; bytes: number } | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    let binary = '';
    // Chunked: String.fromCharCode(...bigArray) overflows the call stack.
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return { base64: btoa(binary), bytes: bytes.length };
  } catch {
    return null;
  }
}

/** The other way, for the admin console. Null when the bytes are not gzip. */
export async function gunzipText(bytes: Uint8Array<ArrayBuffer>): Promise<string | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  } catch {
    return null;
  }
}
