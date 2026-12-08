#!/usr/bin/env node
/**
 * Before/after speed table from two Lighthouse runs (scripts/perf/lighthouse.mjs).
 *   node scripts/perf/report.mjs [before=before] [after=after] [out=reports/perf/speed.md] [title]
 */
import { readFileSync, writeFileSync } from "node:fs";

const [b = "before", a = "after", out = "reports/perf/speed.md", title = "Speed: before / after (Task 2)"] = process.argv.slice(2);
const load = (l) => JSON.parse(readFileSync(`reports/perf/${l}.json`, "utf8"));
const before = load(b);
const after = load(a);
const pct = (x, y) => (x ? `${Math.round(((y - x) / x) * 100)}%` : "–");
const lines = [
  `# ${title}`,
  "",
  `Lighthouse 12.8.2 (performance only), median of ${after.runs} runs per row, production build served locally (\`next start\`).`,
  `Desktop = Lighthouse desktop preset; mobile = default mobile emulation (Moto G-class CPU, slow 4G).`,
  `Before: ${before.date.slice(0, 10)} · After: ${after.date.slice(0, 10)}. Page weight = all bytes transferred; image/font weight are part of it.`,
  "",
  "| Page | Device | Score | LCP | Page weight | Images | Fonts | JS |",
  "|---|---|---|---|---|---|---|---|",
];
for (const x of before.rows) {
  const y = after.rows.find((r) => r.path === x.path && r.formFactor === x.formFactor);
  if (!y) continue;
  lines.push(
    `| ${x.page} | ${x.formFactor} | ${x.score} → **${y.score}** | ${x.lcp.toFixed(2)} s → **${y.lcp.toFixed(2)} s** | ${x.totalKB} → **${y.totalKB} KB** (${pct(x.totalKB, y.totalKB)}) | ${x.imageKB} → **${y.imageKB} KB** | ${x.fontKB} → **${y.fontKB} KB** | ${x.scriptKB} → **${y.scriptKB} KB** |`,
  );
}
const desk = after.rows.filter((r) => r.formFactor === "desktop");
lines.push("", `Desktop LCP target ≤ 1.5 s: ${desk.every((r) => r.lcp <= 1.5) ? "**met on every page**" : "not met on " + desk.filter((r) => r.lcp > 1.5).map((r) => r.page).join(", ")}.`, "", "LCP element after:", "");
for (const r of after.rows.filter((r) => r.formFactor === "desktop")) lines.push(`- ${r.page}: \`${r.lcpElement.replace(/`/g, "'").slice(0, 110)}\``);
writeFileSync(out, lines.join("\n") + "\n");
console.log(lines.join("\n"));
