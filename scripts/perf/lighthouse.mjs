#!/usr/bin/env node
/**
 * Lighthouse on the key pages, desktop + mobile, median of N runs.
 *   node scripts/perf/lighthouse.mjs <label> [base=http://localhost:3100] [runs=3]
 * Writes reports/perf/<label>.json (one row per page × form factor).
 * LH_ONLY=/path,/other re-measures just those pages and updates their rows in an existing file.
 * Needs Chrome: CHROME_PATH, or the Playwright Chromium in /opt/pw-browsers.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [label = "run", base = "http://localhost:3100", runs = "3"] = process.argv.slice(2);
const PAGES = [
  ["Home", "/"],
  ["City page (Agra)", "/cities/agra"],
  ["Accommodation", "/discover-stay/accommodation"],
  ["Blog post", "/blogs/navaratri-in-kanpur"],
];
const chrome = process.env.CHROME_PATH ?? ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const rows = [];
const only = process.env.LH_ONLY?.split(",");
for (const [name, path] of PAGES.filter(([, p]) => !only || only.includes(p))) {
  for (const ff of ["desktop", "mobile"]) {
    const results = [];
    for (let i = 0; i < Number(runs); i++) {
      const out = join(tmpdir(), `lh-${Date.now()}.json`);
      const args = ["-y", "lighthouse@12.8.2", base + path, "--quiet", "--only-categories=performance", "--output=json", `--output-path=${out}`, "--chrome-flags=--headless=new --no-sandbox --disable-gpu"];
      if (ff === "desktop") args.push("--preset=desktop");
      execFileSync("npx", args, { stdio: "ignore", env: { ...process.env, CHROME_PATH: chrome } });
      const r = JSON.parse(readFileSync(out, "utf8"));
      rmSync(out);
      const items = r.audits["resource-summary"].details.items;
      const kb = (type) => Math.round((items.find((x) => x.resourceType === type)?.transferSize ?? 0) / 1024);
      results.push({
        score: Math.round(r.categories.performance.score * 100),
        lcp: r.audits["largest-contentful-paint"].numericValue / 1000,
        fcp: r.audits["first-contentful-paint"].numericValue / 1000,
        cls: r.audits["cumulative-layout-shift"].numericValue,
        tbt: r.audits["total-blocking-time"].numericValue,
        totalKB: kb("total"),
        imageKB: kb("image"),
        scriptKB: kb("script"),
        fontKB: kb("font"),
        lcpElement: r.audits["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet ?? "",
      });
    }
    const pick = (k) => median(results.map((x) => x[k]));
    const row = { page: name, path, formFactor: ff, score: pick("score"), lcp: +pick("lcp").toFixed(2), fcp: +pick("fcp").toFixed(2), cls: +pick("cls").toFixed(3), tbt: Math.round(pick("tbt")), totalKB: pick("totalKB"), imageKB: pick("imageKB"), scriptKB: pick("scriptKB"), fontKB: pick("fontKB"), lcpElement: results[0].lcpElement.slice(0, 160) };
    rows.push(row);
    console.log(`${name.padEnd(18)} ${ff.padEnd(7)} score ${row.score}  LCP ${row.lcp}s  total ${row.totalKB} KB  images ${row.imageKB} KB  js ${row.scriptKB} KB  CLS ${row.cls}`);
  }
}
mkdirSync("reports/perf", { recursive: true });
const file = `reports/perf/${label}.json`;
const merged = only && existsSync(file) ? [...JSON.parse(readFileSync(file, "utf8")).rows.filter((r) => !only.includes(r.path)), ...rows].sort((a, b) => PAGES.findIndex(([, p]) => p === a.path) - PAGES.findIndex(([, p]) => p === b.path)) : rows;
writeFileSync(file, JSON.stringify({ label, base, runs: Number(runs), date: new Date().toISOString(), rows: merged }, null, 2));
