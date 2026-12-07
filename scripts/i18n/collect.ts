/**
 * npm run i18n:collect — builds src/i18n/source/strings.json: every English text the site can show.
 *  1. Data: places, cities, food, festivals, FAQs, stays, events, chatbot answers… (walked recursively)
 *  2. Pages: a headless browser visits every page of a running site (default http://localhost:3100)
 *     and records all visible text, alt text, tooltips, placeholders, labels and page titles.
 * Admin → Translations then machine-translates anything new (Google Cloud Translation).
 * Usage: start the site (npm run build && npm start), then `npm run i18n:collect -- --url http://localhost:3000`.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { normaliseSource } from "../../src/i18n/hash";
import { codeStrings } from "./code-strings";
import { institutions, studentTips } from "../../src/data/campus";
import { cities } from "../../src/data/cities";
import { faqs, cityFaqs } from "../../src/data/faqs";
import { festivals } from "../../src/data/festivals";
import { food, foodTabs } from "../../src/data/food";
import { landmarks, timeline } from "../../src/data/history";
import { heroSlides } from "../../src/data/images";
import { outdoor } from "../../src/data/outdoor";
import { allPlaces } from "../../src/data/places";
import { shopping } from "../../src/data/shopping";
import { team } from "../../src/data/team";
import { site } from "../../src/data/site";
import knowledge from "../../src/data/chatbot-knowledge.json";
import staysFile from "../../src/data/stays.json";
import eventsFile from "../../src/data/events.json";

const OUT = "src/i18n/source/strings.json";
const urlArg = process.argv.indexOf("--url");
const BASE = urlArg > 0 ? process.argv[urlArg + 1] : "http://localhost:3100";
const SKIP_KEYS = /^(slug|id|key|href|url|src|image|images|photos|cover|lat|lon|lng|value|city|mapsQuery|imagesQuery|placeId|query|bookingLinks|bookMyShowUrl|districtUrl|posterImage|link|links\.href|ref|kind|tier|type|monthIndex|date|endDate|time|validTill|lastVerified|unavailableDates|from|to|_readme|_comment)$/;

const strings = new Map<string, string>(); // normalised → original
const blogText = new Set<string>(); // blog titles/excerpts: translated with each post instead
const add = (v: unknown) => {
  if (typeof v !== "string") return;
  const t = normaliseSource(v);
  if (!worth(t)) return;
  strings.set(t, t);
};
function worth(t: string) {
  if (t.length < 2 || t.length > 4000) return false;
  if (!/[A-Za-z]{2}/.test(t)) return false; // needs Latin letters (skips numbers, emoji, Hindi/Urdu)
  if (/^(https?:|mailto:|tel:|\/|#|www\.)/.test(t) || /^[\w.+-]+@[\w-]+\.[\w.]+$/.test(t)) return false;
  if (/^[\w-]+\.(jpg|png|svg|webp|avif|json|xml|css|js)$/i.test(t)) return false;
  if (/^[A-Z0-9_]{2,}$/.test(t) && t.length < 6) return false; // codes like KNU, CNB
  if (/^(Kanpur Ki Kahaani|BookMyShow|District|Booking\.com|MakeMyTrip|Airbnb|Instagram|Facebook|X|Medium|Reddit|Substack|Spotify|WhatsApp|Google Maps|Open-Meteo)$/.test(t)) return false;
  return true;
}
function walk(v: unknown, key = "") {
  if (SKIP_KEYS.test(key)) return;
  if (typeof v === "string") add(v);
  else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
}

// 1. data
walk([cities, festivals, food, foodTabs, timeline, landmarks, heroSlides, outdoor, allPlaces, shopping, team, institutions, studentTips, faqs, site.description, site.tagline]);
for (const c of cities) walk(cityFaqs(c));
walk(staysFile);
walk((eventsFile as { genres: unknown; events: { shortDescription: string; venue: string }[] }).genres);
for (const e of (eventsFile as { events: { shortDescription: string }[] }).events) add(e.shortDescription);
// chatbot: fixed answers, and every intent answer/label filled in for each city
const k = knowledge as unknown as { welcome: string; fallback: string; chips: { label: string }[]; cities: { name: string; slug: string }[]; intents: Record<string, string>[]; topics: { answer: string; links: { label: string }[] }[] };
add(k.welcome);
add(k.fallback);
k.chips.forEach((c) => add(c.label));
for (const i of k.intents) {
  add(i.defaultAnswer);
  add(i.defaultLabel);
  for (const c of k.cities) {
    add(i.answer.replace(/\{city\}/g, c.name));
    add(i.label.replace(/\{city\}/g, c.name));
  }
}
for (const c of k.cities) {
  add(`Here's our guide to ${c.name} ✨`);
  add(`Explore ${c.name}`);
  add(`Stays in ${c.name}`);
}
for (const t of k.topics) {
  add(t.answer);
  t.links.forEach((l) => add(l.label));
}
add("Contact & Feedback");
// text written directly in pages and components
for (const c of codeStrings().strings) add(c.text);
const fromData = strings.size;

// 2. pages (needs a running site)
async function crawl() {
  const sitemap = await fetch(`${BASE}/sitemap.xml`).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  const paths = new Set(["/", "/contact", "/updates", "/subscribe/confirm", "/this-page-does-not-exist", ...[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)]);
  // Blog titles and excerpts are translated with each post (Admin → Translations → blogs), so they're left out below.
  const rss = await fetch(`${BASE}/blogs/rss.xml`).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  const decode = (t: string) => t.replace(/^<!\[CDATA\[|\]\]>$/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  for (const m of rss.matchAll(/<item>[\s\S]*?<\/item>/g)) for (const f of m[0].matchAll(/<(title|description)>([\s\S]*?)<\/\1>/g)) blogText.add(normaliseSource(decode(f[2])));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem("kkk-lang-prompted", "1");
    localStorage.setItem("kkk-test-no-chat-popup", "1");
    localStorage.setItem("kkk-nl-dismissed-at", String(Date.now()));
  });
  const page = await ctx.newPage();
  const grab = () =>
    page.evaluate(() => {
      const out: string[] = [document.title, document.querySelector('meta[name="description"]')?.getAttribute("content") ?? ""];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest("script,style,noscript,code,pre,[data-no-translate],[lang]:not([lang^=en])")) continue;
        out.push(n.nodeValue ?? "");
      }
      for (const el of document.querySelectorAll("[alt],[title],[aria-label],[placeholder]")) for (const a of ["alt", "title", "aria-label", "placeholder"]) out.push(el.getAttribute(a) ?? "");
      return out;
    });
  let n = 0;
  for (const p of paths) {
    try {
      await page.goto(`${BASE}${p}`, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(400);
      (await grab()).forEach(add);
      // tabs and toggles that hide content until clicked
      for (const tab of await page.locator('[role="tab"], [role="toolbar"] button[aria-pressed="false"]').all()) {
        await tab.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(150);
      }
      (await grab()).forEach(add);
      n++;
    } catch (e) {
      console.warn(`skip ${p}: ${String(e).slice(0, 80)}`);
    }
  }
  await browser.close();
  return n;
}

async function main() {
const pages = process.argv.includes("--data-only") ? 0 : await crawl();
// keyed UI strings (src/i18n/*.json) are translated by hand already
const keyed = new Set<string>();
const flat = (o: unknown) => (typeof o === "string" ? keyed.add(normaliseSource(o)) : o && typeof o === "object" && Object.values(o).forEach(flat));
flat(JSON.parse(readFileSync("src/i18n/en.json", "utf8")));
const list = [...strings.keys()].filter((s) => !keyed.has(s) && !blogText.has(s)).sort();
mkdirSync("src/i18n/source", { recursive: true });
writeFileSync(OUT, JSON.stringify(list, null, 0).replace(/","/g, '",\n"') + "\n");
console.log(`${OUT}: ${list.length} strings (${fromData} from data, ${pages} pages crawled), ${list.reduce((a, s) => a + s.length, 0).toLocaleString()} characters`);
}
void main();
