/**
 * Refreshes the parts of src/data/chatbot-knowledge.json that come straight from the site data:
 *   - cities[].facts  (distance, drive/train time, airport — from src/data/cities.ts)
 *   - items           (every place, food spot and market that has its own card/anchor on the site)
 * Everything else in the JSON (intents, answers, synonyms…) is hand-written and left untouched.
 * Run: npm run chatbot:build
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cities } from "../../src/data/cities";
import { food } from "../../src/data/food";
import { allPlaces } from "../../src/data/places";
import { shopping } from "../../src/data/shopping";

const FILE = "src/data/chatbot-knowledge.json";
const kb = JSON.parse(readFileSync(FILE, "utf8"));

const hrs = (s: string) => s.replace(/\s*hrs?\.?$/i, "").trim();
for (const c of kb.cities) {
  const d = cities.find((x) => x.slug === c.slug);
  if (!d) continue; // Kanpur: its own travel answer is written by hand
  c.facts = { km: d.distanceKm, drive: hrs(d.driveTime), train: hrs(d.trainTime), airport: d.nearestAirport };
}

const page = (city: string) => (city === "kanpur" ? null : `/cities/${city}`);
const items: unknown[] = [];
for (const p of allPlaces) {
  items.push({
    id: `place-${p.slug}`,
    type: "places",
    city: p.city,
    name: p.name,
    text: p.description,
    href: p.city === "kanpur" ? `/tourism#${p.slug}` : `${page(p.city)}#${p.slug}`,
  });
}
for (const f of food.filter((x) => !x.sample)) {
  items.push({
    id: `food-${f.slug}`,
    type: "food",
    city: f.city,
    name: f.name,
    text: f.description,
    href: f.city === "kanpur" ? (f.kind === "street" ? `/food-nightlife#${f.slug}` : `/food-nightlife?tab=${f.kind}#${f.slug}`) : `${page(f.city)}#${f.slug}`,
  });
}
for (const s of shopping) {
  items.push({
    id: `shop-${s.slug}`,
    type: "shopping",
    city: s.city,
    name: s.name,
    text: s.knownFor,
    href: s.city === "kanpur" ? `/shopping#${s.slug}` : `${page(s.city)}#${s.slug}`,
  });
}
kb.items = items;
writeFileSync(FILE, JSON.stringify(kb, null, 1) + "\n");
console.log(`${FILE}: ${kb.intents.length} intents, ${kb.cityIntents.length} city intents, ${items.length} items`);
