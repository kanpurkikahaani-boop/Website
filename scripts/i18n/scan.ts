/**
 * npm run i18n:scan — finds hard-coded English in the code that has no translation yet.
 * Scans every page/component (not admin) for text between JSX tags and for text in alt, title,
 * aria-label, placeholder, label, eyebrow, subtitle, intro, description and fallback props. A string is
 * fine when it's a translation key's English (src/i18n/en.json) or is in the content list
 * (src/i18n/source/strings.json, translated in Admin → Translations). Writes reports/i18n-untranslated.md.
 * Exit code 1 with --strict when anything is missing.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { codeStrings } from "./code-strings";
import { normaliseSource } from "../../src/i18n/hash";

const known = new Set<string>((JSON.parse(readFileSync("src/i18n/source/strings.json", "utf8")) as string[]).map(normaliseSource));
const flat = (o: unknown) => (typeof o === "string" ? known.add(normaliseSource(o)) : o && typeof o === "object" && Object.values(o).forEach(flat));
flat(JSON.parse(readFileSync("src/i18n/en.json", "utf8")));

const { files: nFiles, strings } = codeStrings();
// not language: file formats, short codes, brand names, example email addresses
const SAME_IN_EVERY_LANGUAGE = /^([A-Z]{2,4}|Open-Meteo|[\w.+-]+@[\w-]+\.[\w.]+)$/;
const missing = strings.filter((m) => !known.has(m.text) && !SAME_IN_EVERY_LANGUAGE.test(m.text));
mkdirSync("reports", { recursive: true });
const lines = missing.map((m) => `- \`${m.file}:${m.line}\` — ${m.text.replace(/\|/g, "\\|")}`);
writeFileSync("reports/i18n-untranslated.md", `# Hard-coded English without a translation\n\n${missing.length} found. Add them with \`npm run i18n:collect\` (then Admin → Translations), or use a translation key.\n\n${lines.join("\n")}\n`);
console.log(`i18n scan: ${nFiles} files, ${missing.length} hard-coded English strings without a translation → reports/i18n-untranslated.md`);
if (process.argv.includes("--strict") && missing.length) process.exit(1);
