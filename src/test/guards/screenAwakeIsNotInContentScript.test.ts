import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import ts from 'typescript';
import { collectImportGraph, type GraphHost } from '../../../scripts/lib/importGraph';

/**
 * The screen-awake wrapper (src/mobile/screenAwake.ts, native half in
 * native/capacitor-screen-awake and android/.../ScreenAwakePlugin.java) is for
 * the app the student is looking at: the phone tree, and the extension's iframe
 * app through its web fallback. The content script runs on IS Mendelu's own
 * page at `document_start` and has no screen to keep on, so the wrapper and the
 * Capacitor plugin it registers must never be bundled into it. CLAUDE.md, "Two
 * traps", 2: a mobile-only feature reaching shared code drags its dependencies
 * into the content script (the sonner crash in PR #266).
 *
 * Same walker as scripts/lib/__tests__/contentScriptGraph.test.ts, kept here so
 * `npm run check` runs it on every branch. A dynamic `import()` is inlined by
 * WXT too, so this walk follows lazy edges as well as static ones.
 */
const ROOT = process.cwd();
const SRC = join(ROOT, 'src');
const CONTENT_ENTRY = join(SRC, 'entrypoints/content.ts');
const WRAPPER = join(SRC, 'mobile/screenAwake.ts');
const EXTS = ['.ts', '.tsx', '.js', '.jsx'];

const host: GraphHost = {
  read(file) {
    try {
      return readFileSync(file, 'utf8');
    } catch {
      return null;
    }
  },
  resolve(spec, from) {
    let base: string;
    if (spec.startsWith('@/')) base = join(SRC, spec.slice(2));
    else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
    else return null;
    for (const e of EXTS) if (existsSync(base + e)) return base + e;
    for (const e of EXTS) if (existsSync(join(base, `index${e}`))) return join(base, `index${e}`);
    return null;
  },
};

/**
 * The specifiers of the real `import()` calls in a file. Parsed, not matched:
 * `typeof import('x')` and `import('x').Type` are type positions that ship no
 * code, and the parser tells them (ImportTypeNode) from a call.
 */
function lazySpecifiers(file: string, src: string): string[] {
  if (!/\bimport\s*\(/.test(src)) return [];
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, false, kind);
  const out: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0];
      if (arg && ts.isStringLiteralLike(arg)) out.push(arg.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/**
 * collectImportGraph follows static edges only. WXT inlines a lazy `import()`
 * into the content script all the same, so this host hands the walker every
 * lazy edge as a static one too: a helper reached lazily that then imports the
 * wrapper is caught as well.
 */
function followingLazyImports(base: GraphHost): GraphHost {
  return {
    resolve: base.resolve,
    read(file) {
      const src = base.read(file);
      if (src === null) return null;
      return [src, ...lazySpecifiers(file, src).map((s) => `import '${s}';`)].join('\n');
    },
  };
}

describe('the lazy-import host', () => {
  it('follows a lazy import into a helper that imports the wrapper statically', () => {
    const files: Record<string, string> = {
      '/entry.ts': "export const go = () => import('./helper');",
      '/helper.ts': "import { holdScreenAwake } from './screenAwake';",
      '/screenAwake.ts': 'export const holdScreenAwake = 1;',
    };
    const memory: GraphHost = {
      read: (f) => files[f] ?? null,
      resolve: (spec) => (spec.startsWith('./') ? `/${spec.slice(2)}.ts` : null),
    };
    expect(collectImportGraph('/entry.ts', memory).files).not.toContain('/screenAwake.ts');
    expect(collectImportGraph('/entry.ts', followingLazyImports(memory)).files).toContain(
      '/screenAwake.ts'
    );
  });

  it('does not take a type-only import() for a lazy edge', () => {
    const files: Record<string, string> = {
      '/entry.ts': "type T = typeof import('./screenAwake');\nlet u: import('./screenAwake').U;",
      '/screenAwake.ts': 'export const holdScreenAwake = 1;',
    };
    const memory: GraphHost = {
      read: (f) => files[f] ?? null,
      resolve: (spec) => (spec.startsWith('./') ? `/${spec.slice(2)}.ts` : null),
    };
    expect(collectImportGraph('/entry.ts', followingLazyImports(memory)).files).not.toContain(
      '/screenAwake.ts'
    );
  });
});

describe('the screen-awake plugin stays out of the content script', { timeout: 30_000 }, () => {
  const graph = collectImportGraph(CONTENT_ENTRY, followingLazyImports(host));
  const rel = (f: string) => f.replace(`${ROOT}/`, '');

  it('walks a real graph and guards a file that exists', () => {
    // Canaries: an empty walk or a renamed wrapper would pass the rest vacuously.
    expect(graph.files.map(rel)).toContain('src/injector/iframeManager.ts');
    expect(graph.files.length).toBeGreaterThan(50);
    expect(existsSync(WRAPPER)).toBe(true);
  });

  it('does not reach src/mobile/screenAwake.ts', () => {
    expect(graph.files.map(rel)).not.toContain(rel(WRAPPER));
  });
});
