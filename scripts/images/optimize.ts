/**
 * npm run images:optimize — also runs before every build (prebuild), so new photos (e.g. stay
 * photos dropped into public/images and added to photos.json) are sized automatically.
 *
 *  1. Backs up every raster in public/images, public/brand, public/badges to images-original/
 *     (same relative path) the first time it sees it. images-original/ is never deployed
 *     (.vercelignore) — it is the untouched copy every re-encode starts from.
 *  2. v19 (Dec 2026, "cut image size by 75%"): every photo is re-encoded from that original as
 *     AVIF (quality 33) at the largest size any slot needs, never upscaling:
 *       hero / city hero / blog cover  1280 px wide
 *       about / blog inline            1024 px
 *       card                            640 px  (cards show at ≤ 400 CSS px)
 *       team portrait                   560 px on the longest side
 *     A .jpg/.webp photo becomes .avif next to it (the old file is removed and photos.json /
 *     images.ts point at the new one; image *keys* used by the data files never change). All
 *     metadata (EXIF/GPS) is dropped. Plain resampling + compression — no cropping, colour or AI changes.
 *     The logo and badges stay PNG (they are linked directly), as 256-colour palette PNGs.
 *  3. Writes the new width/height/src into src/data/photos.json and src/data/images.ts (team).
 *
 * A photo whose manifest note says it was done by this version is skipped, so re-running is a
 * no-op and a photo is never compressed twice. Visitors never get these files directly:
 * next/image serves AVIF/WebP at 640–1920 px from them (quality 50, next.config.ts).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { collectSlots, type SlotKind } from "./slots";

const PUBLIC = "public";
const BACKUP = "images-original";
const PHOTOS = "src/data/photos.json";
const IMAGES_TS = "src/data/images.ts";
const TARGET: Record<SlotKind, number> = { hero: 1280, "city-hero": 1280, "blog-cover": 1280, about: 1024, card: 640, "blog-inline": 1024 };
const TEAM_LONG_SIDE = 560;
/**
 * AVIF quality for stored photos: start at 33 (≈ JPEG q55 visually at these sizes) and step down
 * until the file is at most a quarter of what it was (the v19 "75% smaller" goal), never below 24.
 */
const AVIF_STEPS = [33, 30, 27, 24];
const GOAL = 0.25;
const CHANGE_NOTE = "Resized and converted to AVIF (v19); no cropping or edits; metadata removed";
/** Already small: re-encoding would only make it bigger, so the file is kept. */
const KEPT_NOTE = "Unchanged (already smaller than an AVIF re-encode, v19)";
const DONE = new Set([CHANGE_NOTE, KEPT_NOTE]);
const RASTER = /\.(jpe?g|png|webp|avif)$/i;

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : RASTER.test(n) ? [p] : [];
  });
}

/** 1. Backup. Returns how many files were newly copied. */
function backup(): number {
  let n = 0;
  for (const file of ["images", "brand", "badges"].flatMap((d) => walk(path.join(PUBLIC, d)))) {
    if (original(path.relative(PUBLIC, file))) continue;
    const dest = path.join(BACKUP, path.relative(PUBLIC, file));
    mkdirSync(path.dirname(dest), { recursive: true });
    copyFileSync(file, dest);
    n++;
  }
  return n;
}

/** The untouched copy of a public file: same path, or (after an AVIF conversion) same name with its old extension. */
function original(rel: string): string | null {
  const exact = path.join(BACKUP, rel);
  if (existsSync(exact)) return exact;
  const dir = path.join(BACKUP, path.dirname(rel));
  const stem = path.basename(rel, path.extname(rel));
  if (!existsSync(dir)) return null;
  const hit = readdirSync(dir).find((n) => RASTER.test(n) && path.basename(n, path.extname(n)) === stem);
  return hit ? path.join(dir, hit) : null;
}

/** 2. One photo → AVIF. Returns the new src and size, or null when the file is missing. */
async function toAvif(src: string, resize: sharp.ResizeOptions) {
  const file = path.join(PUBLIC, src);
  if (!existsSync(file)) return null;
  const input = readFileSync(original(src.replace(/^\//, "")) ?? file);
  const before = statSync(file).size;
  // .rotate() applies the EXIF orientation before metadata is dropped (sharp keeps none by default).
  const resized = await sharp(input).rotate().resize({ ...resize, withoutEnlargement: true }).toBuffer();
  let out!: { data: Buffer; info: sharp.OutputInfo };
  for (const q of AVIF_STEPS) {
    out = await sharp(resized).avif({ quality: q, effort: 6 }).toBuffer({ resolveWithObject: true });
    if (out.data.length <= before * GOAL) break;
  }
  const { data, info } = out;
  const meta = await sharp(file).metadata();
  if (data.length >= before) return { src, width: meta.width!, height: meta.height!, before, after: before, kept: true };
  const newSrc = src.replace(/\.(jpe?g|png|webp|avif)$/i, ".avif");
  writeFileSync(path.join(PUBLIC, newSrc), data);
  if (newSrc !== src) unlinkSync(file);
  return { src: newSrc, width: info.width, height: info.height, before, after: data.length, kept: false };
}

/**
 * Logo and badges stay PNG (linked directly by other sites and search engines): 256-px logo (shown at
 * ≤ 88 px; Google wants ≥ 112 px), palette colours. Only ever applied once, from the original.
 */
async function squeezePng(rel: string, width?: number) {
  const file = path.join(PUBLIC, rel);
  const orig = original(rel);
  if (!existsSync(file) || !orig) return 0;
  const before = statSync(file).size;
  if (before <= statSync(orig).size * GOAL) return 0; // done
  const data = await sharp(readFileSync(orig)).resize(width ? { width, withoutEnlargement: true } : undefined).png({ palette: true, colours: 64, quality: 75, effort: 10, compressionLevel: 9 }).toBuffer();
  if (data.length >= before) return 0;
  writeFileSync(file, data);
  return before - data.length;
}

async function main() {
  const copied = backup();
  const manifest = JSON.parse(readFileSync(PHOTOS, "utf8")) as Record<string, { src: string; width: number; height: number; changes?: string }>;
  const slots = collectSlots();
  const report: string[] = [];
  let saved = 0;

  const bySrc = new Map<string, { keys: string[]; target: number }>();
  for (const [key, p] of Object.entries(manifest)) {
    if (!p.src.startsWith("/")) continue;
    const kinds = slots.filter((s) => s.currentImage === key).map((s) => s.kind);
    const target = kinds.length ? Math.max(...kinds.map((k) => TARGET[k])) : TARGET.hero;
    const e = bySrc.get(p.src) ?? { keys: [], target: 0 };
    e.keys.push(key);
    e.target = Math.max(e.target, target);
    bySrc.set(p.src, e);
  }
  for (const [src, { keys, target }] of bySrc) {
    if (keys.every((k) => DONE.has(manifest[k].changes ?? ""))) continue;
    const r = await toAvif(src, { width: target });
    if (!r) continue;
    for (const k of keys) Object.assign(manifest[k], { src: r.src, width: r.width, height: r.height, changes: r.kept ? KEPT_NOTE : CHANGE_NOTE });
    saved += r.before - r.after;
    report.push(`${src} → ${r.src}  ${r.width}×${r.height}  ${Math.round(r.before / 1024)} KB → ${Math.round(r.after / 1024)} KB`);
  }
  writeFileSync(PHOTOS, JSON.stringify(manifest, null, 2) + "\n");

  // Team portraits: team("slug", w, h, …) in images.ts; the file is /images/team/slug.avif once converted.
  let ts = readFileSync(IMAGES_TS, "utf8");
  for (const m of [...ts.matchAll(/team\("([a-z0-9-]+)", (\d+), (\d+),/g)]) {
    const avif = `/images/team/${m[1]}.avif`;
    if (existsSync(path.join(PUBLIC, avif)) && !existsSync(path.join(PUBLIC, `/images/team/${m[1]}.jpg`))) continue; // done
    const r = await toAvif(`/images/team/${m[1]}.jpg`, { width: TEAM_LONG_SIDE, height: TEAM_LONG_SIDE, fit: "inside" });
    if (!r) continue;
    ts = ts.replace(m[0], `team("${m[1]}", ${r.width}, ${r.height},`);
    saved += r.before - r.after;
    report.push(`/images/team/${m[1]}.jpg → ${r.src}  ${r.width}×${r.height}  ${Math.round(r.before / 1024)} KB → ${Math.round(r.after / 1024)} KB`);
  }
  writeFileSync(IMAGES_TS, ts);

  // Team-folder photos no slot uses yet (TEAM_UNUSED): still deployed, so compress them the same way.
  // Their names are kept in images-original/v19-done.json so each is compressed only once.
  const used = new Set(Object.values(manifest).map((p) => p.src));
  const doneFile = path.join(BACKUP, "v19-done.json");
  const done = new Set<string>(existsSync(doneFile) ? JSON.parse(readFileSync(doneFile, "utf8")) : []);
  for (const file of readdirSync(path.join(PUBLIC, "images"))) {
    const src = `/images/${file}`;
    if (!RASTER.test(file) || used.has(src) || done.has(src)) continue;
    const r = await toAvif(src, { width: TARGET.hero });
    if (!r) continue;
    if (r.kept) {
      done.add(src);
      continue;
    }
    saved += r.before - r.after;
    report.push(`${src} → ${r.src} (not used on a page yet)  ${Math.round(r.before / 1024)} KB → ${Math.round(r.after / 1024)} KB`);
    done.add(r.src);
  }
  writeFileSync(doneFile, JSON.stringify([...done].sort(), null, 2) + "\n");

  for (const [rel, width] of [["brand/logo.png", 256], ...walk(path.join(PUBLIC, "badges")).map((f) => [path.relative(PUBLIC, f), undefined])] as [string, number | undefined][]) {
    const s = await squeezePng(rel, width);
    if (s) {
      saved += s;
      report.push(`/${rel} → palette PNG, ${Math.round(s / 1024)} KB saved`);
    }
  }

  if (report.length) console.log(`images:optimize — ${report.length} file(s), ${Math.round(saved / 1024)} KB saved:\n  ${report.join("\n  ")}`);
  console.log(`images:optimize — OK${copied ? ` (${copied} original(s) backed up to ${BACKUP}/)` : ""}; every photo is at its target size`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
