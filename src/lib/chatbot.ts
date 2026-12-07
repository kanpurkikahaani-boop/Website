/**
 * Keyword chatbot: matches a visitor's message against src/data/chatbot-knowledge.json.
 * Handles typos (edit distance), plurals/prefixes, Hinglish and Hindi/Urdu keywords, and
 * city mentions ("hotels in banaras" → stays intent + Varanasi). Pure: shared by widget and tests.
 */
import raw from "@/data/chatbot-knowledge.json";

export interface ChatLink {
  label: string;
  href: string;
}
export interface ChatChip {
  label: string;
  query: string;
}
export interface BotReply {
  text: string;
  links: ChatLink[];
  chips: ChatChip[];
  /** what matched (for tests/analytics) */
  match: string;
}

interface City {
  slug: string;
  name: string;
  aliases: string[];
}
interface Intent {
  id: string;
  keywords: string[];
  answer: string;
  label: string;
  href: string;
  cityHref?: Record<string, string>;
  defaultAnswer: string;
  defaultLabel: string;
  defaultHref: string;
}
interface Topic {
  id: string;
  keywords: string[];
  answer: string;
  links: ChatLink[];
  chips?: ChatChip[];
}

export const knowledge = raw as unknown as { welcome: string; chips: ChatChip[]; fallback: string; cities: City[]; intents: Intent[]; topics: Topic[] };

const STOP = new Set(["the", "a", "an", "to", "in", "of", "is", "are", "me", "i", "my", "for", "and", "or", "on", "at", "what", "which", "where", "how", "can", "you", "please", "pls", "tell", "about", "some", "any", "best", "good", "near", "with", "ke", "ki", "ka", "ko", "me", "mein", "main", "hai", "hain", "kya", "kahan", "kaha", "batao", "bataiye", "do", "de", "se", "aur", "को", "के", "की", "का", "में", "है", "क्या", "कहाँ", "और", "से", "میں", "کے", "کی", "کا", "ہے", "کیا", "کہاں", "اور"]);

export function normalise(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ٟ]/g, "") // Arabic-script diacritics
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const tokens = (s: string) => normalise(s).split(" ").filter((t) => t && !STOP.has(t));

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

/** How well a query word matches a keyword word: 1 exact, 0.8 plural/prefix, 0.7 typo, 0 none. */
export function wordMatch(q: string, k: string) {
  if (q === k) return 1;
  if (k.length >= 4 && q.length >= 4 && (q.startsWith(k) || k.startsWith(q)) && Math.abs(q.length - k.length) <= 3) return 0.8;
  const max = k.length <= 3 ? 0 : k.length <= 5 ? 1 : 2;
  return max && distance(q, k, max) <= max ? 0.7 : 0;
}

/** Score a keyword phrase against the query words: every word of the phrase must be found. */
function phraseScore(q: string[], keyword: string) {
  const kw = tokens(keyword);
  if (!kw.length) return 0;
  let sum = 0;
  for (const k of kw) {
    const best = Math.max(0, ...q.map((w) => wordMatch(w, k)));
    if (!best) return 0;
    sum += best * Math.min(k.length, 8);
  }
  return sum * (kw.length > 1 ? 1.3 : 1);
}

const bestScore = (q: string[], keywords: string[]) => Math.max(0, ...keywords.map((k) => phraseScore(q, k)));

export function findCity(q: string[], text: string): City | null {
  const norm = normalise(text);
  for (const c of knowledge.cities) {
    for (const a of c.aliases) {
      const na = normalise(a);
      if (na.includes(" ") ? norm.includes(na) : q.some((w) => wordMatch(w, na) >= (na.length >= 5 ? 0.7 : 1))) return c;
    }
  }
  return null;
}

const fill = (s: string, c: City) => s.replace(/\{city\}/g, c.name).replace(/\{slug\}/g, c.slug);
const MIN = 3.5;

export function reply(message: string): BotReply {
  const q = tokens(message);
  const city = findCity(q, message);
  // words that only name the city shouldn't also count as topic matches
  const qNoCity = city ? q.filter((w) => !city.aliases.some((a) => wordMatch(w, normalise(a)) >= 0.7)) : q;

  const intent = knowledge.intents.map((i) => ({ i, s: bestScore(qNoCity, i.keywords) })).sort((a, b) => b.s - a.s)[0];
  const topic = knowledge.topics.map((t) => ({ t, s: bestScore(q, t.keywords) })).sort((a, b) => b.s - a.s)[0];

  if (intent && intent.s >= MIN && !(topic && topic.s > intent.s * 1.4)) {
    const it = intent.i;
    if (city) {
      const href = it.cityHref?.[city.slug] ?? it.href;
      return { text: fill(it.answer, city), links: [{ label: fill(it.label, city), href: fill(href, city) }], chips: [], match: `${it.id}:${city.slug}` };
    }
    return { text: it.defaultAnswer, links: [{ label: it.defaultLabel, href: it.defaultHref }], chips: cityChips(it.id), match: it.id };
  }
  if (topic && topic.s >= MIN) return { text: topic.t.answer, links: topic.t.links, chips: topic.t.chips ?? [], match: topic.t.id };
  if (city) {
    return {
      text: `Here's our guide to ${city.name} ✨`,
      links: [{ label: `Explore ${city.name}`, href: city.slug === "kanpur" ? "/tourism" : `/cities/${city.slug}` }, { label: `Stays in ${city.name}`, href: `/discover-stay/accommodation?city=${city.slug}` }],
      chips: [],
      match: `city:${city.slug}`,
    };
  }
  // No good match: suggest the closest topics and offer the Contact page.
  const near = [
    ...knowledge.intents.map((i) => ({ label: i.defaultLabel, query: i.keywords[0], s: bestScore(q, i.keywords) })),
    ...knowledge.topics.filter((t) => t.links.length).map((t) => ({ label: t.links[0].label, query: t.keywords[0], s: bestScore(q, t.keywords) })),
  ]
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map(({ label, query }) => ({ label, query }));
  return { text: knowledge.fallback, links: [{ label: "Contact & Feedback", href: "/contact" }], chips: near.length ? near : knowledge.chips.slice(0, 4), match: "fallback" };
}

/** "Which city?" chips after an intent without a city (e.g. "where to stay"). */
function cityChips(intentId: string): ChatChip[] {
  const intent = knowledge.intents.find((i) => i.id === intentId)!;
  const word = intent.keywords[0];
  return knowledge.cities.map((c) => ({ label: c.name, query: `${word} ${c.name}` }));
}
