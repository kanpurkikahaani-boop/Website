/**
 * npm run events:check (before every build): src/data/events.json and src/data/metro.json are valid.
 * npm run events:check -- --live: also opens every booking link and the official metro pages.
 *   District event pages must load (200) and name the event; BookMyShow blocks automated visits
 *   (403), so its city links are reported as "check by hand" rather than failed.
 */
import { readFileSync } from "node:fs";
import { parseEventsFile, isBrowseUrl } from "../../src/lib/events-data";
import { brokenRefs, metro } from "../../src/lib/metro";

const errors: string[] = [];
const { events, genres } = parseEventsFile(JSON.parse(readFileSync("src/data/events.json", "utf8")));
for (const e of events) {
  if (!e.posterImage && !e.sample) console.warn(`note: ${e.id} has no poster (a branded placeholder is shown)`);
  if (e.sample) console.warn(`SAMPLE event still in events.json: ${e.id}`);
}
const orange = metro.stations.filter((s) => s.line === "orange");
if (orange.length !== 21) errors.push(`metro.json: Orange Line should list 21 stations, found ${orange.length}`);
for (const b of brokenRefs()) errors.push(`metro.json: nearby ref doesn't match a card on the site: ${b}`);
const ids = new Set(metro.stations.map((s) => s.id));
for (const r of metro.routes) for (const s of r.stops) if (!ids.has(s)) errors.push(`metro.json: route ${r.id} has unknown stop ${s}`);

if (errors.length) {
  console.error(`events/metro check failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`events.json: ${events.length} events, ${genres.length} genres OK · metro.json: ${metro.stations.length} stations, ${metro.routes.length} routes OK`);

async function live() {
  const UA = "Mozilla/5.0 (compatible; KanpurKiKahaaniLinkCheck/1.0)";
  const get = async (url: string) => {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow" });
      return { status: r.status, text: r.ok ? await r.text() : "" };
    } catch (e) {
      return { status: 0, text: String(e) };
    }
  };
  const bad: string[] = [];
  const manual = new Set<string>();
  for (const e of events) {
    for (const url of [e.districtUrl, e.bookMyShowUrl]) {
      const { status, text } = await get(url);
      const isBms = url.includes("bookmyshow.com");
      if (isBms && (status === 403 || status === 0)) {
        manual.add(url);
        continue;
      }
      if (status !== 200) bad.push(`${e.id}: ${url} → ${status}`);
      else if (!isBms && !isBrowseUrl(url) && !text.toLowerCase().includes(e.title.split(/[–(|]/)[0].trim().toLowerCase().slice(0, 12))) bad.push(`${e.id}: ${url} loads but doesn't mention "${e.title}"`);
      else console.log(`ok  ${status} ${url}`);
    }
  }
  for (const url of Object.values(metro.official).filter((v) => v.startsWith("https://"))) {
    const { status } = await get(url);
    if (status !== 200) bad.push(`metro official link ${url} → ${status}`);
    else console.log(`ok  ${status} ${url}`);
  }
  for (const u of manual) console.log(`check by hand (BookMyShow blocks automated visits): ${u}`);
  if (bad.length) {
    console.error(`broken links:\n- ${bad.join("\n- ")}`);
    process.exit(1);
  }
}
if (process.argv.includes("--live")) void live();
