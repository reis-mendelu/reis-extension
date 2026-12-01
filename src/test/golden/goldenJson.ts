/**
 * The one text form a golden snapshot is compared in: JSON with every object's
 * keys sorted, two-space indented, ending in a newline.
 *
 * Sorted, because several producers fill objects as promises settle (the
 * replay's `files`, `syllabuses` and `classmates` under p-limit), so insertion
 * order is a race and would make a snapshot flake. Dates become ISO strings and
 * `undefined` members are dropped, the way `JSON.stringify` drops them, so the
 * file says exactly what a consumer of the value would see.
 */
export function goldenJson(value: unknown): string {
  return JSON.stringify(normalise(value), null, 2) + '\n';
}

function normalise(v: unknown): unknown {
  if (v === undefined || typeof v === 'function') return undefined;
  if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString();
  if (v instanceof Map) return normalise(Object.fromEntries(v));
  if (v instanceof Set) return [...v].map((x) => normalise(x) ?? null);
  // A DOM node in a parser's output would otherwise be walked property by
  // property, parent pointers included.
  if (typeof (v as { nodeType?: unknown }).nodeType === 'number') {
    return `[DOM ${(v as { nodeName?: string }).nodeName ?? 'node'}]`;
  }
  if (Array.isArray(v)) return v.map((x) => normalise(x) ?? null);
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(v).sort()) {
    const n = normalise((v as Record<string, unknown>)[key]);
    if (n !== undefined) out[key] = n;
  }
  return out;
}

/** A parser's result, or the error it threw: a page that starts or stops throwing is a change too. */
export async function settle(run: () => unknown): Promise<unknown> {
  try {
    return { result: await run() };
  } catch (e) {
    return { threw: e instanceof Error ? `${e.name}: ${e.message}` : String(e) };
  }
}
