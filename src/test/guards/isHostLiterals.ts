import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

/**
 * Counts `is.mendelu.cz` where it can reach a URL: string, template, regex and
 * JSX text literals, in any case, escaped (`is\\.mendelu\\.cz`) or not. Comments
 * are not counted: "live on is.mendelu.cz, November 2026" records where a page
 * was read, it builds no URL. A host assembled from pieces (`'is.' + 'mendelu.cz'`)
 * is beyond a literal counter; review catches that.
 */
const HOST = /is(?:\\{1,2})?\.mendelu(?:\\{1,2})?\.cz/gi;

const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const DATA = /\.(json|html|css|xml|svg|txt|ya?ml|webmanifest)$/;
const NOT_SHIPPED = /^src\/test\/|(^|\/)(__tests__|__mocks__|fixtures)\/|\.(test|spec)\.[a-z]+$/;

const LITERAL_KINDS = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.RegularExpressionLiteral,
  ts.SyntaxKind.JsxText,
]);

const occurrences = (text: string): number => text.match(HOST)?.length ?? 0;

function countInCode(file: string, source: string): number {
  const kind = /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, kind);
  let n = 0;
  const visit = (node: ts.Node): void => {
    // getText, not .text: a regex or a JSX text has no `.text`, and the raw
    // source still contains the host exactly as written.
    if (LITERAL_KINDS.has(node.kind)) n += occurrences(node.getText(sf));
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return n;
}

function walk(dir: string, out: string[]): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

/** `{ 'src/…': count }` for every shipped file under `src/` and `capacitor/` that names the host. */
export function countIsHostLiterals(root: string): Record<string, number> {
  const counts: Record<string, number> = {};
  const dirs = ['src', 'capacitor'].map((d) => join(root, d)).filter((d) => existsSync(d));
  for (const path of dirs.flatMap((d) => walk(d, []))) {
    const file = relative(root, path).split('\\').join('/');
    if (NOT_SHIPPED.test(file)) continue;
    const isCode = CODE.test(file);
    if (!isCode && !DATA.test(file)) continue;
    const source = readFileSync(path, 'utf8');
    if (!/mendelu/i.test(source)) continue;
    const n = isCode ? countInCode(file, source) : occurrences(source);
    if (n > 0) counts[file] = n;
  }
  return counts;
}
