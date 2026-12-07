/**
 * Intent-based chatbot. Knowledge lives in src/data/chatbot-knowledge.json (see its _readme).
 *
 * How a message is understood:
 *  1. normalise  – lowercase, strip punctuation/diacritics, unify Devanagari/Urdu spellings
 *  2. city       – find which of the six cities is mentioned (aliases, typos, Hindi/Urdu script)
 *  3. tokens     – drop filler words, map synonyms to one word (होटल / hotal / rooms → hotel),
 *                  fix typos against the known vocabulary
 *  4. type       – what kind of question it is (timings, tickets, food, stay, travel…)
 *  5. score      – compare with every intent's training phrases (weighted word overlap);
 *                  the city and question type push the right intent up and the wrong ones down
 * Pure (no React/DOM): shared by the chat widget and tests/chatbot.test.ts.
 */
import raw from "@/data/chatbot-knowledge.json";
import type { Lang } from "@/i18n/config";

export type L = Record<Lang, string>;
export interface ChatLink {
  label: L;
  href: string;
  /** switch the site language instead of navigating */
  setLang?: Lang;
}
export interface ChatChip {
  label: L;
  query: string;
}
export interface BotReply {
  text: L;
  link?: ChatLink;
  extraLinks?: ChatLink[];
  chips: ChatChip[];
  /** what matched, e.g. "kanpur-zoo", "stay:agra", "ask:stay", "fallback" (tests/analytics) */
  match: string;
  /** English-only text from site data: translate it with the content dictionary */
  translate?: boolean;
  city?: string;
  /** set when the bot asked "which city?" — the next message is read with this intent */
  pending?: string;
}
export interface ChatContext {
  city?: string;
  pending?: string;
}

interface City {
  slug: string;
  name: L;
  aliases: string[];
  anchors: Record<string, string>;
  bestTime: L;
  bestFor: L;
  facts?: { km: number; drive: string; train: string; airport: string };
}
interface Intent {
  id: string;
  type: string;
  city: string | null;
  phrases: string[];
  keywords?: string[];
  answer: L;
  link: { label: L; href: string; setLang?: Lang };
  chips: string[];
  missing?: string;
}
interface CityIntent {
  id: string;
  type: string;
  phrases: string[];
  keywords?: string[];
  answer: L;
  link: { label: L; href: string };
  chips: string[];
  askCity: boolean;
  cityAnswer?: Record<string, L>;
  cityHref?: Record<string, string>;
}
interface Item {
  id: string;
  type: string;
  city: string;
  name: string;
  text: string;
  href: string;
}
interface Knowledge {
  ui: Record<string, L>;
  chips: ChatChip[];
  cities: City[];
  synonyms: Record<string, string[]>;
  questionTypes: Record<string, string[]>;
  offTopic: { keywords: string[]; otherPlaces: string[] };
  cityIntents: CityIntent[];
  intents: Intent[];
  items: Item[];
}

export const knowledge = raw as unknown as Knowledge;
export const LANGS: Lang[] = ["en", "hi", "bho", "ur"];

// ───────────────────────── text helpers
const STOP = new Set(
  (
    "the a an to in of is are am be was me i my we our us you your for and or on at what whats which where how who can could would should will shall do does did please pls plz tell about some any near with this that it its there here have has get got want need know let im " +
    "ke ki ka ko me mein main mai hai hain h tha kya kahan kaha kaun kon batao bataiye btao bhai yaar ji se aur par pe bhi ye yeh wo woh koi kuch hum hame mujhe muje apna apne sakte sakta sakti hoga hogi chahiye " +
    "को के की का में मे है हैं क्या कहाँ कहां और से पर भी यह ये कोई कुछ हम मुझे सकते चाहिए बताइए बताओ जी " +
    "میں کے کی کا کو ہے ہیں کیا کہاں اور سے پر بھی یہ کوئی کچھ ہم مجھے سکتے چاہیے بتائیے جی"
  ).split(" "),
);

export function normalise(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, "") // Arabic-script diacritics
    .replace(/़/g, "") // Devanagari nukta: ज़ → ज
    .replace(/ँ/g, "ं") // chandrabindu → anusvara
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[هۃ]/g, "ہ")
    .replace(/[’'`]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0];
    prev[0] = i;
    let rowMin = prev[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = tmp;
      rowMin = Math.min(rowMin, prev[j]);
    }
    if (rowMin > max) return max + 1;
  }
  return prev[b.length];
}

/** 1 exact · 0.85 plural/prefix · 0.75 typo · 0 different word */
export function wordMatch(q: string, k: string) {
  if (q === k) return 1;
  const n = Math.min(q.length, k.length);
  if (n >= 4 && (q.startsWith(k) || k.startsWith(q)) && Math.abs(q.length - k.length) <= 3) return 0.85;
  const max = n < 4 ? 0 : n <= 6 ? 1 : 2;
  return max && distance(q, k, max) <= max ? 0.75 : 0;
}

// ───────────────────────── vocabulary (built once)
const SITE_NAME = /\b(kanpur|kanpuur) ?(ki|kee) ?(kahaani|kahani|kahaanee)\b|कानपुर की कहानी|کانپور کی کہانی/g;
const synonymOf = new Map<string, string>();
const multiSynonyms: [string, string][] = [];
for (const [canon, list] of Object.entries(knowledge.synonyms)) {
  for (const w of [canon, ...list]) {
    const n = normalise(w);
    if (n.includes(" ")) multiSynonyms.push([n, canon]);
    else if (!synonymOf.has(n)) synonymOf.set(n, canon);
  }
}
multiSynonyms.push(["kitna door", "far"], ["kitni door", "far"], ["kitni dur", "far"], ["kitna dur", "far"], ["how far", "far"], ["kitne ka", "ticket"], ["j k", "jk"], ["guest house", "guesthouse"], ["service apartment", "serviceapartment"]);
multiSynonyms.sort((a, b) => b[0].length - a[0].length);

interface CityAlias {
  slug: string;
  alias: string;
}
const cityAliases: CityAlias[] = knowledge.cities
  .flatMap((c) => c.aliases.map((a) => ({ slug: c.slug, alias: normalise(a) })))
  .sort((a, b) => b.alias.length - a.alias.length);

/** Find city mentions; replaces them with "@slug" tokens. */
function markCities(text: string) {
  let s = ` ${text} `;
  for (const { slug, alias } of cityAliases.filter((a) => a.alias.includes(" "))) s = s.split(` ${alias} `).join(` @${slug} `);
  const words = s.trim().split(" ");
  const single = cityAliases.filter((a) => !a.alias.includes(" "));
  return words.map((w) => {
    if (w.startsWith("@") || STOP.has(w)) return w;
    const exact = single.find((a) => a.alias === w);
    if (exact) return `@${exact.slug}`;
    // typos only for longer names: "kanpr", "varansi", "lucknw"; never short words like "agar"
    if (w.length >= 5) {
      const near = single.find((a) => a.alias.length >= 6 && wordMatch(w, a.alias) >= 0.75 && !synonymOf.has(w));
      if (near) return `@${near.slug}`;
    }
    return w;
  });
}

function canonWords(text: string) {
  let s = ` ${normalise(text).replace(SITE_NAME, "kkksite")} `;
  for (const [from, to] of multiSynonyms) s = s.split(` ${from} `).join(` ${to} `);
  return markCities(s.trim())
    .filter((w) => w && !STOP.has(w))
    .map((w) => synonymOf.get(w) ?? w);
}

// Phrases of every intent, tokenised the same way
interface Entry {
  kind: "intent" | "city" | "item";
  id: string;
  type: string;
  city: string | null;
  phrases: string[][];
  keywords: string[];
}
const entries: Entry[] = [
  ...knowledge.intents.map((i) => ({ kind: "intent" as const, id: i.id, type: i.type, city: i.city, phrases: i.phrases.map(canonWords), keywords: (i.keywords ?? []).map((k) => canonWords(k).join(" ")).filter(Boolean) })),
  ...knowledge.cityIntents.map((i) => ({ kind: "city" as const, id: i.id, type: i.type, city: null, phrases: i.phrases.map((p) => canonWords(p.replace(/\{city\}/g, "cityname")).map((w) => (w === "cityname" ? "@city" : w))), keywords: (i.keywords ?? []).map((k) => canonWords(k).join(" ")) })),
  ...knowledge.items.map((i) => ({ kind: "item" as const, id: i.id, type: i.type, city: i.city, phrases: [canonWords(i.name.replace(/\(.*?\)/g, " ")), canonWords(i.name)], keywords: [] })),
];

// Inverse document frequency: rare words ("imambara") count more than common ones ("place")
const df = new Map<string, number>();
for (const e of entries) for (const w of new Set([...e.phrases.flat(), ...e.keywords.flatMap((k) => k.split(" "))])) df.set(w, (df.get(w) ?? 0) + 1);
const N = entries.length;
const idf = (w: string) => (w.startsWith("@") ? 0.6 : Math.log(1 + N / (df.get(w) ?? 0.5)));
// Known spellings → the word they stand for: every vocabulary word, plus every synonym spelling
const spellings: [string, string][] = [...df.keys()].filter((w) => !w.startsWith("@")).map((w) => [w, w]);
for (const [spelling, canon] of synonymOf) if (spelling !== canon && df.has(canon)) spellings.push([spelling, canon]);

/** Fix a query word: exact, or the closest known spelling ("hotls" → hotel, "itenary" → itinerary). */
function resolveWord(w: string): [string, number] {
  if (w.startsWith("@") || df.has(w)) return [w, 1];
  let best: [string, number] = [w, 0];
  for (const [spelling, canon] of spellings) {
    const m = wordMatch(w, spelling);
    if (m > best[1] || (m === best[1] && m > 0 && (df.get(canon) ?? 0) > (df.get(best[0]) ?? 0))) best = [canon, m];
  }
  return best[1] ? best : [w, 1];
}

const typeWords = new Map<string, string[]>();
for (const [type, words] of Object.entries(knowledge.questionTypes)) {
  for (const w of words) {
    const c = canonWords(w).join(" ");
    if (c) typeWords.set(c, [...(typeWords.get(c) ?? []), type]);
  }
}

// ───────────────────────── understanding a message
export interface Parsed {
  words: string[];
  weights: number[];
  cities: string[];
  /** the city the question is about (destination, not "from") */
  city: string | null;
  types: Set<string>;
  raw: string;
}

export function parse(message: string): Parsed {
  const rawNorm = normalise(message);
  const resolved = canonWords(message).map(resolveWord);
  const words = resolved.map(([w]) => w);
  const weights = resolved.map(([, m]) => m);
  const cities = [...new Set(words.filter((w) => w.startsWith("@")).map((w) => w.slice(1)))];
  // "from lucknow to kanpur" / "lucknow se kanpur": the city after from/se is the origin
  let city: string | null = null;
  if (cities.length === 1) city = cities[0];
  else if (cities.length > 1) {
    const marked = markCities(` ${rawNorm} `.trim());
    const origins = new Set<string>();
    marked.forEach((w, i) => {
      if (!w.startsWith("@")) return;
      if (marked[i - 1] === "from" || marked[i + 1] === "se" || marked[i + 1] === "से" || marked[i + 1] === "سے") origins.add(w.slice(1));
    });
    const dest = cities.filter((c) => !origins.has(c));
    const pool = dest.length ? dest : cities;
    city = pool.find((c) => c !== "kanpur") ?? pool[0];
  }
  const types = new Set<string>();
  const joined = ` ${words.join(" ")} `;
  for (const [w, ts] of typeWords) if (joined.includes(` ${w} `)) ts.forEach((t) => types.add(t));
  return { words, weights, cities, city, types, raw: rawNorm };
}

function overlap(q: Parsed, phrase: string[], wildcardCity: boolean) {
  if (!phrase.length || !q.words.length) return 0;
  // "@city" stands for any city, except one the phrase already names ("kanpur to {city}")
  const match = (a: string, b: string) => (a === b ? 1 : wildcardCity && b === "@city" && a.startsWith("@") && !phrase.includes(a) ? 1 : 0);
  let pHit = 0,
    pAll = 0;
  for (const p of phrase) {
    const w = p === "@city" ? 0.6 : idf(p);
    pAll += w;
    let best = 0;
    q.words.forEach((x, i) => (best = Math.max(best, match(x, p) * q.weights[i])));
    pHit += w * best;
  }
  let qHit = 0,
    qAll = 0;
  q.words.forEach((x, i) => {
    const w = x.startsWith("@") ? 0.6 : df.has(x) ? idf(x) : 1.2;
    qAll += w;
    if (phrase.some((p) => match(x, p))) qHit += w * q.weights[i];
  });
  return 0.6 * (pHit / pAll) + 0.4 * (qHit / qAll);
}

export interface Scored {
  entry: Entry;
  score: number;
}

export function rank(q: Parsed): Scored[] {
  const joined = ` ${q.words.join(" ")} `;
  return entries
    .map((entry) => {
      let score = Math.max(...entry.phrases.map((p) => overlap(q, p, entry.kind === "city")));
      if (entry.keywords.some((k) => k && joined.includes(` ${k} `))) score += 0.15;
      if (entry.city) {
        if (q.cities.length && !q.cities.includes(entry.city)) score *= 0.2;
        else if (q.city === entry.city) score += 0.05;
        else if (!q.cities.length) score *= 0.85; // "what to eat" shouldn't jump to one city's dish
      } else if (entry.kind === "intent" && q.city) score -= 0.08; // a city was named: prefer city answers
      if (q.types.size) score += q.types.has(entry.type) ? 0.12 : -0.06;
      if (entry.kind === "item") score -= 0.08; // hand-written answers win ties
      if (entry.kind === "city") score -= 0.03;
      return { entry, score };
    })
    .sort((a, b) => b.score - a.score);
}

// ───────────────────────── building replies
const fillAll = (t: L, vars: (lang: Lang) => Record<string, string | number>): L =>
  Object.fromEntries(LANGS.map((l) => [l, Object.entries(vars(l)).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), t[l] ?? t.en)])) as L;
const cityBy = (slug: string | null | undefined) => knowledge.cities.find((c) => c.slug === slug);
const cityVars = (c: City) => (lang: Lang) => ({
  city: c.name[lang],
  km: c.facts?.km ?? "",
  drive: c.facts?.drive ?? "",
  train: c.facts?.train ?? "",
  airport: c.facts?.airport ?? "",
  best: c.bestTime[lang],
  bestFor: c.bestFor[lang],
});
const same = (s: string): L => ({ en: s, hi: s, bho: s, ur: s });

function cityIntentReply(ci: CityIntent, c: City): BotReply {
  const href = ci.cityHref?.[c.slug] ?? c.anchors[ci.link.href.slice(1, -1)] ?? c.anchors.page;
  return {
    text: ci.cityAnswer?.[c.slug] ?? fillAll(ci.answer, cityVars(c)),
    link: { label: fillAll(ci.link.label, cityVars(c)), href },
    chips: chipsFor(ci.chips, c.slug, `${ci.id}:${c.slug}`),
    match: `${ci.id}:${c.slug}`,
    city: c.slug,
  };
}

function intentReply(i: Intent): BotReply {
  return { text: i.answer, link: { label: i.link.label, href: i.link.href, ...(i.link.setLang ? { setLang: i.link.setLang } : {}) }, chips: chipsFor(i.chips, i.city, i.id), match: i.id, city: i.city ?? undefined };
}

/** Chip ids → buttons. "food" = city template for the current city; "food:agra" = fixed city; else an intent id. */
function chipsFor(ids: string[], city: string | null | undefined, self: string): ChatChip[] {
  const out: ChatChip[] = [];
  for (const id of ids) {
    const [base, fixed] = id.split(":");
    const ci = knowledge.cityIntents.find((x) => x.id === base);
    const c = cityBy(fixed ?? city);
    if (ci && c) {
      if (`${ci.id}:${c.slug}` === self) continue;
      out.push({ label: fillAll(ci.link.label, cityVars(c)), query: ci.phrases[0].replace(/\{city\}/g, c.name.en).replace(c.slug === "kanpur" ? / from kanpur$/ : /$^/, "") });
    } else if (ci) {
      const general = knowledge.chips.find((x) => x.query.includes(base === "stay" ? "stay" : base === "places" ? "places" : base));
      if (general) out.push(general);
    } else {
      const it = knowledge.intents.find((x) => x.id === id);
      if (it && it.id !== self) out.push({ label: it.link.label, query: it.phrases[0] });
    }
  }
  return out.slice(0, 3);
}

const cityChips = (ci: CityIntent): ChatChip[] => knowledge.cities.map((c) => ({ label: c.name, query: ci.phrases[0].replace(/\{city\}/g, c.name.en) }));

// Accommodation filters from the message: budget and stay type → URL params the page understands
const STAY_TYPES: [RegExp, string][] = [
  [/service ?apartments?|serviced apartments?|apartments?|flat/, "Service Apartment"],
  [/homestays?|home ?stay/, "Homestay"],
  [/guest ?houses?/, "Guest House"],
  [/\bvillas?\b|विला|ولا/, "Villa"],
  [/\bresorts?\b|रिसॉर्ट|ریزورٹ/, "Resort"],
  [/\bhostels?\b|हॉस्टल/, "Hostel"],
  [/\blodges?\b/, "Lodge"],
];
export function stayFilters(rawNorm: string) {
  const p: { min?: number; max?: number; types: string[] } = { types: [] };
  const num = (s: string) => Number(s.replace(/k$/, "000"));
  const under = rawNorm.match(/(?:under|below|less than|max|maximum|upto|up to|within|budget|tak|से कम|تک)\s*(?:rs|inr|₹)?\s*(\d{3,6}k?|\dk)/) ?? rawNorm.match(/(\d{3,6})\s*(?:se kam|से कम|سے کم|tak|तक|or less|max)/);
  if (under) p.max = num(under[1]);
  const over = rawNorm.match(/(?:above|over|more than|min|minimum)\s*(?:rs|inr|₹)?\s*(\d{3,6}k?)/);
  if (over) p.min = num(over[1]);
  for (const [re, t] of STAY_TYPES) if (re.test(rawNorm) && !p.types.includes(t)) p.types.push(t);
  return p;
}
function withStayFilters(reply: BotReply, rawNorm: string): BotReply {
  if (!reply.link || !reply.link.href.startsWith("/discover-stay/accommodation")) return reply;
  // every stay listing is a sample: say so whenever the bot sends someone there
  const note = knowledge.ui.staysSample;
  const link = reply.link;
  const r = { ...reply, link, text: Object.fromEntries(LANGS.map((l) => [l, `${reply.text[l]} ${note[l]}`])) as L };
  const f = stayFilters(rawNorm);
  if (!f.max && !f.min && !f.types.length) return r;
  const [path, query = ""] = link.href.split("?");
  const parts = query ? query.split("&") : [];
  if (f.types.length) parts.push(`types=${f.types.map(encodeURIComponent).join(",")}`);
  if (f.min) parts.push(`min=${f.min}`);
  if (f.max) parts.push(`max=${f.max}`);
  const extra = (lang: Lang) => [f.types.join(", "), f.max ? knowledge.ui.budgetUnder[lang].replace("{n}", String(f.max)) : "", f.min ? knowledge.ui.budgetOver[lang].replace("{n}", String(f.min)) : ""].filter(Boolean).join(" · ");
  const label = Object.fromEntries(LANGS.map((l) => [l, `${link.label[l]} (${extra(l)})`])) as L;
  return { ...r, link: { ...link, href: `${path}?${parts.join("&")}`, label } };
}

function fallback(kind: "offTopic" | "fallback" | "weather", q: Parsed): BotReply {
  const chips = knowledge.chips.slice(0, 4);
  if (kind === "weather") {
    const c = cityBy(q.city);
    return { text: knowledge.ui.weather, link: { label: knowledge.ui.weatherLabel, href: c ? c.anchors.weather : "/weather" }, chips, match: "fallback" };
  }
  return { text: knowledge.ui[kind], link: { label: knowledge.ui.contactLabel, href: "/contact" }, chips, match: "fallback" };
}

const offTopicWords = knowledge.offTopic.keywords.map(normalise);
const otherPlaces = knowledge.offTopic.otherPlaces.map(normalise);
const WEATHER = /\b(weather|mausam|temperature|forecast|rain|barish|baarish)\b|मौसम|बारिश|موسم|بارش/;
const hasPhrase = (raw: string, p: string) => ` ${raw} `.includes(` ${p} `);

export const THRESHOLD = 0.5;

export function reply(message: string, ctx: ChatContext = {}): BotReply {
  const q = parse(message);
  if (!q.words.length && !q.raw) return fallback("fallback", q);

  // Answer to "which city?": a bare city name completes the pending question
  if (ctx.pending && q.city && q.words.filter((w) => !w.startsWith("@")).length <= 1) {
    const ci = knowledge.cityIntents.find((x) => x.id === ctx.pending);
    const c = cityBy(q.city);
    if (ci && c) return withStayFilters(cityIntentReply(ci, c), q.raw);
  }

  if (WEATHER.test(q.raw)) return fallback("weather", q);
  const ranked = rank(q);
  const top = ranked[0];
  const offTopic = offTopicWords.some((w) => hasPhrase(q.raw, w)) || (!q.cities.length && otherPlaces.some((w) => hasPhrase(q.raw, w)));
  if (offTopic) return fallback("offTopic", q);

  // A bare city name ("agra", "बनारस") → that city's guide
  if (q.cities.length === 1 && q.words.every((w) => w.startsWith("@"))) {
    const c = cityBy(q.city)!;
    return {
      text: fillAll(knowledge.ui.cityGuide, cityVars(c)),
      link: { label: fillAll(knowledge.ui.cityGuideLabel, cityVars(c)), href: c.anchors.page },
      chips: chipsFor(["places", "food", "stay"], c.slug, ""),
      match: `city:${c.slug}`,
      city: c.slug,
    };
  }

  if (!top || top.score < THRESHOLD) return fallback("fallback", q);
  const e = top.entry;
  if (e.kind === "intent") return withStayFilters(intentReply(knowledge.intents.find((i) => i.id === e.id)!), q.raw);
  if (e.kind === "item") {
    const it = knowledge.items.find((i) => i.id === e.id)!;
    const c = cityBy(it.city)!;
    const ci = knowledge.cityIntents.find((x) => x.type === it.type)!;
    return { text: same(it.text), translate: true, link: { label: same(it.name), href: it.href }, chips: chipsFor([ci?.id ?? "places", "stay"], c.slug, ""), match: e.id, city: c.slug };
  }
  const ci = knowledge.cityIntents.find((x) => x.id === e.id)!;
  const c = cityBy(q.city ?? (ci.askCity ? null : ctx.city ?? null));
  if (!c) {
    if (!ci.askCity) {
      // e.g. "blogs" with no city → the general page
      const general = knowledge.intents.find((i) => i.type === ci.type && !i.city);
      if (general) return intentReply(general);
    }
    return { text: knowledge.ui.askCity, chips: cityChips(ci), match: `ask:${ci.id}`, pending: ci.id };
  }
  return withStayFilters(cityIntentReply(ci, c), q.raw);
}

/** Welcome message with the starter chips. */
export const welcome = (): BotReply => ({ text: knowledge.ui.welcome, chips: knowledge.chips, match: "welcome" });
