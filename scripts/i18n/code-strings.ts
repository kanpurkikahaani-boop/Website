/** Every visible English string written directly in the code (JSX text and text props). Shared by collect + scan. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { normaliseSource } from "../../src/i18n/hash";

const PROPS = new Set(["alt", "title", "aria-label", "placeholder", "label", "eyebrow", "subtitle", "intro", "description", "fallback", "caption"]);
const ENTITIES: Record<string, string> = { apos: "'", amp: "&", quot: '"', lt: "<", gt: ">", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", mdash: "—", ndash: "–", nbsp: " ", hellip: "…", middot: "·", rarr: "→", larr: "←" };
const decode = (s: string) => s.replace(/&(\w+);/g, (m, e) => ENTITIES[e] ?? m).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

export function codeStrings() {
  const files: string[] = [];
  const walk = (d: string) =>
    readdirSync(d).forEach((f) => {
      const p = join(d, f);
      if (statSync(p).isDirectory()) {
        if (!/admin/.test(p)) walk(p);
      } else if (p.endsWith(".tsx")) files.push(p);
    });
  walk("src");
  const out: { file: string; line: number; text: string }[] = [];
  for (const file of files) {
    const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const report = (node: ts.Node, raw: string) => {
      const text = normaliseSource(decode(raw));
      if (/[A-Za-z]{2}/.test(text) && !/^(https?:|\/|#|mailto:)/.test(text)) out.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, text });
    };
    const visit = (node: ts.Node): void => {
      if (ts.isJsxElement(node) && /data-no-translate|lang="(hi|ur|bho)"/.test(node.openingElement.getText())) return;
      if (ts.isJsxText(node)) report(node, node.text);
      if (ts.isJsxAttribute(node) && PROPS.has(node.name.getText()) && node.initializer) {
        const init = node.initializer;
        if (ts.isStringLiteral(init)) report(init, init.text);
        else if (ts.isJsxExpression(init) && init.expression && ts.isStringLiteral(init.expression)) report(init, init.expression.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return { files: files.length, strings: out };
}
