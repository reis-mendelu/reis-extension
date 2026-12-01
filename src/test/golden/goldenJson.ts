/**
 * The one text form a golden snapshot is compared in: JSON with every object's
 * keys sorted, two-space indented, ending in a newline.
 *
 * Sorted, because several producers fill objects as promises settle (the
 * replay's `files`, `syllabuses` and `classmates` under p-limit), so insertion
 * order is a race and would make a snapshot flake. A producer whose order is
 * deterministic and meaningful passes `sortKeys: false`. Dates become ISO strings and
 * `undefined` members are dropped, the way `JSON.stringify` drops them, so the
 * file says exactly what a consumer of the value would see.
 */
export function goldenJson(value: unknown, opts: { sortKeys?: boolean } = {}): string {
  // `?? 'null'`: JSON.stringify gives undefined (not JSON) for a top-level undefined.
  return (JSON.stringify(normalise(value, opts.sortKeys ?? true), null, 2) ?? 'null') + '\n';
}

function normalise(v: unknown, sortKeys: boolean): unknown {
  if (v === undefined || typeof v === 'function') return undefined;
  if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString();
  if (v instanceof Map) return normalise(Object.fromEntries(v), sortKeys);
  if (v instanceof Set) return [...v].map((x) => normalise(x, sortKeys) ?? null);
  // A DOM node in a parser's output would otherwise be walked property by
  // property, parent pointers included.
  if (typeof (v as { nodeType?: unknown }).nodeType === 'number') {
    return `[DOM ${(v as { nodeName?: string }).nodeName ?? 'node'}]`;
  }
  if (Array.isArray(v)) return v.map((x) => normalise(x, sortKeys) ?? null);
  const out: Record<string, unknown> = {};
  const keys = Object.keys(v);
  for (const key of sortKeys ? keys.sort() : keys) {
    const n = normalise((v as Record<string, unknown>)[key], sortKeys);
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
