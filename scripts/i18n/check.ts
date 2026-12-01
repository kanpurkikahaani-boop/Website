/**
 * npm run i18n:check (also runs before every build)
 * 1. Every key in en.json exists in hi.json, bho.json and ur.json, and vice versa.
 * 2. Each translation keeps the same {placeholders}.
 * 3. Every literal key used in the code (t("…"), <T k="…">, tKey="…", key: "…") exists in en.json.
 * 4. bho.json and ur.json carry the "Pending native-speaker review" note; Bhojpuri isn't a copy of Hindi.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

type Dict = Record<string, unknown>;
const load = (l: string) => JSON.parse(readFileSync(`src/i18n/${l}.json`, "utf8")) as Dict;
const flat = (d: Dict, p = ""): Record<string, string> =>
  Object.entries(d).reduce<Record<string, string>>((acc, [k, v]) => {
    if (k === "_comment") return acc;
    const key = p ? `${p}.${k}` : k;
    if (v && typeof v === "object") Object.assign(acc, flat(v as Dict, key));
    else acc[key] = String(v);
    return acc;
  }, {});

const errors: string[] = [];
const en = flat(load("en"));
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

const others: Record<string, Record<string, string>> = {};
for (const l of ["hi", "bho", "ur"]) {
  const raw = load(l);
  const d = flat(raw);
  others[l] = d;
  for (const k of Object.keys(en)) {
    if (!(k in d)) errors.push(`${l}.json is missing "${k}"`);
    else if (vars(d[k]) !== vars(en[k])) errors.push(`${l}.json "${k}" has placeholders {${vars(d[k])}} but en.json has {${vars(en[k])}}`);
    else if (!d[k].trim()) errors.push(`${l}.json "${k}" is empty`);
  }
  for (const k of Object.keys(d)) if (!(k in en)) errors.push(`${l}.json has "${k}", which isn't in en.json`);
  if ((l === "bho" || l === "ur") && !String(raw._comment ?? "").startsWith("Pending native-speaker review")) errors.push(`${l}.json must start its _comment with "Pending native-speaker review"`);
}
// Bhojpuri must be real Bhojpuri: flag if too many long strings are identical to Hindi.
const long = Object.keys(en).filter((k) => en[k].length > 25 && !/^[\d{}₹ ·→↔–()+%.,A-Za-z/]+$/.test(en[k]));
const same = long.filter((k) => others.bho[k] === others.hi[k]);
if (same.length > long.length * 0.05) errors.push(`bho.json repeats Hindi for ${same.length} of ${long.length} sentences: ${same.slice(0, 5).join(", ")}…`);

// keys used in code
const files: string[] = [];
const walk = (dir: string) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|json)$/.test(f) && !p.includes("/admin/")) files.push(p);
  }
};
walk("src");
const used = new Set<string>();
for (const f of files) {
  if (f.endsWith(".json")) continue;
  const s = readFileSync(f, "utf8");
  for (const m of s.matchAll(/\bt\(\s*"([a-zA-Z][\w.-]+)"/g)) used.add(m[1]);
  for (const m of s.matchAll(/<T\s+k="([\w.-]+)"/g)) used.add(m[1]);
  for (const m of s.matchAll(/\bkey: "((?:nav|cities|footer)\.[\w.-]+)"/g)) used.add(m[1]);
  for (const m of s.matchAll(/tKey[=:]\s*"([\w.-]+)"/g)) {
    // a prefix (PageHero/SectionHeader) or a full key (breadcrumbs)
    const k = m[1];
    if (!(k in en) && !Object.keys(en).some((x) => x.startsWith(`${k}.`))) errors.push(`${f}: tKey "${k}" isn't in en.json`);
  }
}
for (const k of used) if (!(k in en)) errors.push(`code uses "${k}", which isn't in en.json`);

if (errors.length) {
  console.error(`i18n check failed (${errors.length}):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`i18n check: ${Object.keys(en).length} keys × 4 languages OK; ${used.size} literal keys used in code; Bhojpuri differs from Hindi in ${long.length - same.length}/${long.length} sentences.`);
