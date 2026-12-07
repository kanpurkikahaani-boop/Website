/**
 * npm run images:optimize — also runs before every build (prebuild), so new photos (e.g. stay
 * photos dropped into public/images and added to photos.json) are sized automatically.
 *
 *  1. Backs up every raster in public/images, public/brand, public/badges to images-original/
 *     (same relative path) the first time it sees it. images-original/ is never deployed
 *     (.vercelignore) — it is the untouched copy to re-export from.
 *  2. Resizes each photo the site shows to the largest size any slot needs, never upscaling:
 *       hero / city hero / blog cover  1600 px wide
 *       about                          1200 px
 *       card                            800 px
 *       team portrait                   800 px on the longest side
 *     and re-encodes it in its own format (JPEG mozjpeg q80, WebP q80, AVIF q60 ≈ JPEG q80) with
 *     all metadata (EXIF/GPS) dropped. Plain resampling only — no cropping, colour or AI changes.
 *  3. Writes the new width/height into src/data/photos.json and src/data/images.ts (team).
 *
 * A file that is already within its target width (± 1 px) and was written by this script is skipped,
 * so re-running is a no-op and a photo is never compressed twice. Visitors never get these files
 * directly: next/image serves AVIF/WebP at 640–1920 px from them (quality 75).
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { collectSlots, type SlotKind } from "./slots";

const PUBLIC = "public";
const BACKUP = "images-original";
const PHOTOS = "src/data/photos.json";
const IMAGES_TS = "src/data/images.ts";
const TARGET: Record<SlotKind, number> = { hero: 1600, "city-hero": 1600, "blog-cover": 1600, about: 1200, card: 800, "blog-inline": 1200 };
const TEAM_LONG_SIDE = 800;
const CHANGE_NOTE = "Resized and recompressed (no cropping or edits); metadata removed";
/** Already small and well compressed: re-encoding would only make it bigger, so the file is kept. */
const KEPT_NOTE = "Renamed; otherwise unchanged (already within the size target)";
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
    const dest = path.join(BACKUP, path.relative(PUBLIC, file));
    if (existsSync(dest)) continue;
    mkdirSync(path.dirname(dest), { recursive: true });
    copyFileSync(file, dest);
    n++;
  }
  return n;
}

async function encode(input: Buffer, file: string, resize: sharp.ResizeOptions) {
  // .rotate() applies the EXIF orientation before metadata is dropped (sharp keeps none by default).
  const img = sharp(input).rotate().resize({ ...resize, withoutEnlargement: true });
  const ext = path.extname(file).toLowerCase();
  const out =
    ext === ".avif" ? img.avif({ quality: 60, effort: 6 })
    : ext === ".webp" ? img.webp({ quality: 80 })
    : ext === ".png" ? img.png({ compressionLevel: 9, palette: false })
    : img.jpeg({ quality: 80, mozjpeg: true });
  const { data, info } = await out.toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** 2. One photo: returns its new size, or null when it is already done. */
async function optimise(src: string, resize: sharp.ResizeOptions, target: number, done: boolean) {
  const file = path.join(PUBLIC, src);
  if (!existsSync(file)) return null;
  const meta = await sharp(file).metadata();
  const swap = (meta.orientation ?? 1) >= 5; // EXIF says rotate 90°
  const w = swap ? meta.height! : meta.width!;
  const h = swap ? meta.width! : meta.height!;
  const longest = resize.width ? w : Math.max(w, h);
  if (done && longest <= target + 1) return null;
  const orig = path.join(BACKUP, src);
  const input = readFileSync(existsSync(orig) ? orig : file);
  const before = statSync(file).size;
  const r = await encode(input, file, resize);
  // Never make a file bigger at the same size (already well compressed): keep it, just record it.
  if (r.data.length >= before && r.width === w) return { width: w, height: h, before, after: before, kept: true };
  writeFileSync(file, r.data);
  return { width: r.width, height: r.height, before, after: r.data.length, kept: false };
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
    const target = kinds.length ? Math.max(...kinds.map((k) => TARGET[k])) : 1600;
    const e = bySrc.get(p.src) ?? { keys: [], target: 0 };
    e.keys.push(key);
    e.target = Math.max(e.target, target);
    bySrc.set(p.src, e);
  }
  for (const [src, { keys, target }] of bySrc) {
    const done = keys.every((k) => manifest[k].changes === CHANGE_NOTE || manifest[k].changes === KEPT_NOTE);
    const r = await optimise(src, { width: target }, target, done);
    if (!r) continue;
    for (const k of keys) Object.assign(manifest[k], { width: r.width, height: r.height, changes: r.kept ? KEPT_NOTE : CHANGE_NOTE });
    saved += r.before - r.after;
    report.push(`${src}  → ${r.width}×${r.height}  ${Math.round(r.before / 1024)} KB → ${Math.round(r.after / 1024)} KB`);
  }
  writeFileSync(PHOTOS, JSON.stringify(manifest, null, 2) + "\n");

  // Team portraits: sizes live in images.ts as team("slug", w, h, …).
  let ts = readFileSync(IMAGES_TS, "utf8");
  for (const m of [...ts.matchAll(/team\("([a-z0-9-]+)", (\d+), (\d+),/g)]) {
    const src = `/images/team/${m[1]}.jpg`;
    const long = Math.max(+m[2], +m[3]);
    const r = await optimise(src, { width: TEAM_LONG_SIDE, height: TEAM_LONG_SIDE, fit: "inside" }, TEAM_LONG_SIDE, long <= TEAM_LONG_SIDE + 1);
    if (!r) continue;
    ts = ts.replace(m[0], `team("${m[1]}", ${r.width}, ${r.height},`);
    saved += r.before - r.after;
    report.push(`${src}  → ${r.width}×${r.height}  ${Math.round(r.before / 1024)} KB → ${Math.round(r.after / 1024)} KB`);
  }
  writeFileSync(IMAGES_TS, ts);

  if (report.length) console.log(`images:optimize — ${report.length} photo(s), ${Math.round(saved / 1024)} KB saved:\n  ${report.join("\n  ")}`);
  console.log(`images:optimize — OK${copied ? ` (${copied} original(s) backed up to ${BACKUP}/)` : ""}; every photo is at its target size`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
