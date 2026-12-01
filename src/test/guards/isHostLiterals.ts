import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

/**
 * Counts `is.mendelu.cz` where it can reach a URL: string, template, regex and
 * JSX text literals. Comments are not counted: "live on is.mendelu.cz,
 * November 2026" records where a page was read, it builds no URL.
 */
export const LITERAL = 'is.mendelu.cz';

const CODE = /\.(ts|tsx|mts|js|mjs)$/;
const DATA = /\.(json|html|css)$/;
const NOT_SHIPPED = /(^|\/)(__tests__|__mocks__|test|fixtures)\/|\.(test|spec)\.[a-z]+$/;

const LITERAL_KINDS = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.RegularExpressionLiteral,
  ts.SyntaxKind.JsxText,
]);

const occurrences = (text: string): number => text.split(LITERAL).length - 1;

function countInCode(file: string, source: string): number {
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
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

/** `{ 'src/…': count }` for every shipped file under `src/` that names the host. */
export function countIsHostLiterals(root: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const path of walk(join(root, 'src'), [])) {
    const file = relative(root, path).split('\\').join('/');
    if (NOT_SHIPPED.test(file)) continue;
    const isCode = CODE.test(file);
    if (!isCode && !DATA.test(file)) continue;
    const source = readFileSync(path, 'utf8');
    if (!source.includes(LITERAL)) continue;
    const n = isCode ? countInCode(file, source) : occurrences(source);
    if (n > 0) counts[file] = n;
  }
  return counts;
}
