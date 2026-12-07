/**
 * One-off generator for src/data/chatbot-knowledge.json from the site's own data.
 * After the first run the JSON is the source: edit it by hand. Re-running overwrites it
 * (use `--force`), so only do that if you want to start again from the site data.
 */
import { existsSync, writeFileSync } from "node:fs";
import { cities } from "../../src/data/cities";
import { festivals } from "../../src/data/festivals";
import { food } from "../../src/data/food";
import { landmarks } from "../../src/data/history";
import { outdoor } from "../../src/data/outdoor";
import { kanpurPlaces, allPlaces } from "../../src/data/places";
import { shopping } from "../../src/data/shopping";
import { institutions } from "../../src/data/campus";
import { metro } from "../../src/lib/metro";

const OUT = "src/data/chatbot-knowledge.json";
if (existsSync(OUT) && !process.argv.includes("--force")) {
  console.log(`${OUT} exists — edit it by hand (or pass --force to regenerate from site data).`);
  process.exit(0);
}
const words = (s: string) => s.toLowerCase().replace(/[()&,.'’]/g, " ").replace(/\s+/g, " ").trim();
const topics: unknown[] = [];
const add = (id: string, keywords: string[], answer: string, links: { label: string; href: string }[], chips?: string[]) =>
  topics.push({ id, keywords: [...new Set(keywords.map(words).filter(Boolean))], answer, links, ...(chips ? { chips } : {}) });

// Kanpur places (Tourism page cards have id = slug)
for (const p of kanpurPlaces) add(`place-${p.slug}`, [p.name, p.name.split("(")[0], p.slug.replace(/-/g, " ")], `${p.name} (${p.area}): ${p.description}`, [{ label: `See ${p.name.split("(")[0].trim()}`, href: `/tourism#${p.slug}` }]);
for (const l of landmarks) if (!kanpurPlaces.some((p) => p.slug === l.slug)) add(`landmark-${l.slug}`, [l.name, l.slug.replace(/-/g, " ")], `${l.name}: ${l.description}`, [{ label: `Read about ${l.name}`, href: `/culture-history#${l.slug}` }]);
for (const f of festivals) add(`festival-${f.slug}`, [f.name, f.slug.replace(/-/g, " "), ...f.name.split(" & ")], `${f.name} (${f.month}): ${f.description}`, [{ label: `${f.name} in Kanpur`, href: `/celebrations#${f.slug}` }]);
for (const f of food.filter((x) => x.city === "kanpur" && !x.sample)) add(`food-${f.slug}`, [f.name, f.eyebrow], `${f.name} (${f.area}): ${f.description}`, [{ label: `See ${f.name}`, href: `/food-nightlife?tab=${f.kind}#${f.slug}` }]);
for (const f of food.filter((x) => x.city !== "kanpur")) {
  const c = cities.find((x) => x.slug === f.city)!;
  add(`food-${f.slug}`, [f.name, `${f.name} ${c.name}`], `${f.name} in ${c.name} (${f.area}): ${f.description}`, [{ label: `Food in ${c.name}`, href: `/cities/${c.slug}#food-title` }]);
}
for (const s of shopping) {
  const c = s.city === "kanpur" ? null : cities.find((x) => x.slug === s.city)!;
  add(`shop-${s.slug}`, [s.name, s.slug.replace(/-/g, " ")], `${s.name} (${s.area}): ${s.knownFor}`, [c ? { label: `Shopping in ${c.name}`, href: `/cities/${c.slug}#shop-title` } : { label: `See ${s.name}`, href: `/shopping#${s.slug}` }]);
}
for (const o of outdoor) add(`outdoor-${o.slug}`, [o.name], `${o.name}: ${o.description}`, [{ label: `See ${o.name}`, href: `/outdoor-sports#${o.slug}` }]);
for (const p of allPlaces.filter((x) => x.city !== "kanpur")) {
  const c = cities.find((x) => x.slug === p.city)!;
  add(`place-${p.slug}`, [p.name, p.slug.replace(/-/g, " ")], `${p.name}, ${c.name}: ${p.description}`, [{ label: `Places in ${c.name}`, href: `/cities/${c.slug}#places-title` }]);
}
for (const i of institutions) add(`campus-${i.slug}`, [i.name, i.slug.replace(/-/g, " ")], `${i.name} (${i.area}): ${i.description}`, [{ label: "Campus Life", href: `/discover-stay/campus#${i.slug}` }]);
for (const s of metro.stations.filter((x) => x.line === "orange")) add(`metro-${s.id}`, [`${s.name} metro`, `${s.name} station`], `${s.name} is on Kanpur Metro's Orange Line (${s.status === "operational" ? "running now" : "coming soon"}).`, [{ label: `${s.name} station guide`, href: `/discover-stay/metro-lines#station-${s.id}` }]);

const doc = {
  _readme:
    "Chatbot knowledge. Edit freely. 'cities': names and spellings people use (incl. Hindi/Urdu/Hinglish). 'intents': questions that need a city ({city} = name, {slug} = URL slug); without a city the bot uses 'defaultHref'. 'topics': fixed answers; keywords are matched loosely (typos OK). Answers are written in English and translated with the site's content dictionary (npm run i18n:content). Links are site paths: add #anchors or ?query to land on the exact section.",
  welcome: "Hey, what can I help you with?",
  chips: [
    { label: "Places to visit 🏛️", query: "places to visit" },
    { label: "Where to stay 🏨", query: "where to stay" },
    { label: "Food to try 🍛", query: "food to try" },
    { label: "Read our blogs 📖", query: "blogs" },
    { label: "Contact us 📞", query: "contact" },
  ],
  fallback: "Sorry, I didn't quite get that 🙈 Did you mean one of these? You can also write to us on the Contact page.",
  cities: [
    { slug: "kanpur", name: "Kanpur", aliases: ["kanpur", "kanpoor", "knp", "cawnpore", "कानपुर", "کانپور"] },
    { slug: "lucknow", name: "Lucknow", aliases: ["lucknow", "lko", "lakhnau", "lakhnow", "लखनऊ", "لکھنؤ"] },
    { slug: "agra", name: "Agra", aliases: ["agra", "taj", "आगरा", "آگرہ"] },
    { slug: "prayagraj", name: "Prayagraj", aliases: ["prayagraj", "allahabad", "prayag", "sangam", "प्रयागराज", "इलाहाबाद", "پریاگ راج", "الہ آباد"] },
    { slug: "varanasi", name: "Varanasi", aliases: ["varanasi", "banaras", "benaras", "benares", "kashi", "वाराणसी", "बनारस", "काशी", "وارانسی", "بنارس"] },
    { slug: "ayodhya", name: "Ayodhya", aliases: ["ayodhya", "ayodya", "ram mandir", "अयोध्या", "ایودھیا"] },
  ],
  intents: [
    {
      id: "stay",
      keywords: ["stay", "stays", "hotel", "hotels", "where to stay", "accommodation", "room", "rooms", "homestay", "hostel", "lodge", "resort", "booking", "rukna", "rukne", "kahan ruke", "thehrna", "होटल", "ठहरना", "रुकना", "कमरा", "ہوٹل", "رہائش", "ٹھہرنا"],
      answer: "Here are the best stays in {city} 👉",
      label: "View stays in {city}",
      href: "/discover-stay/accommodation?city={slug}",
      defaultAnswer: "We list stays in all six cities, with prices, dates and booking links 🏨",
      defaultLabel: "Find a stay",
      defaultHref: "/discover-stay/accommodation",
    },
    {
      id: "food",
      keywords: ["food", "eat", "eating", "dish", "dishes", "restaurant", "restaurants", "street food", "food to try", "chaat", "sweets", "khana", "khaana", "khane", "khaane", "kya khaye", "nashta", "biryani", "खाना", "खाने", "व्यंजन", "کھانا", "کھانے"],
      answer: "Hungry? Here's what to eat in {city} 🍛",
      label: "Food in {city}",
      href: "/cities/{slug}#food-title",
      cityHref: { kanpur: "/food-nightlife" },
      defaultAnswer: "Kanpur eats well: laddus, chaat, handi biryani and more 🍛",
      defaultLabel: "Food & Night Life",
      defaultHref: "/food-nightlife",
    },
    {
      id: "places",
      keywords: ["places", "places to visit", "visit", "sightseeing", "see", "attractions", "tourist", "things to do", "ghumne", "ghoomne", "ghumna", "dekhne", "jagah", "ghumne ki jagah", "घूमने", "जगह", "देखने", "पर्यटन", "گھومنے", "جگہ", "سیر"],
      answer: "Here are the top places to visit in {city} 🏛️",
      label: "Places in {city}",
      href: "/cities/{slug}#places-title",
      cityHref: { kanpur: "/tourism" },
      defaultAnswer: "Start with Kanpur's best places, or pick a nearby city 🏛️",
      defaultLabel: "Places to visit in Kanpur",
      defaultHref: "/tourism",
    },
    {
      id: "events",
      keywords: ["events", "event", "concert", "comedy", "show", "shows", "whats on", "what's on", "tickets", "program", "karyakram", "कार्यक्रम", "इवेंट", "تقریب", "تقریبات"],
      answer: "Here's what's on in {city} 🎟️",
      label: "Events in {city}",
      href: "/events?city={slug}",
      defaultAnswer: "Concerts, comedy and workshops across the six cities 🎟️",
      defaultLabel: "Upcoming events",
      defaultHref: "/events",
    },
    {
      id: "weather",
      keywords: ["weather", "temperature", "rain", "forecast", "mausam", "garmi", "sardi", "मौसम", "तापमान", "بارش", "موسم"],
      answer: "Here's the live weather in {city} ☀️",
      label: "Weather in {city}",
      href: "/weather?city={slug}",
      defaultAnswer: "Live weather, the 7-day forecast and rain radar ☀️",
      defaultLabel: "Kanpur weather",
      defaultHref: "/weather",
    },
    {
      id: "news",
      keywords: ["news", "headlines", "latest", "khabar", "samachar", "ख़बर", "खबर", "समाचार", "خبر", "خبریں"],
      answer: "Here are today's headlines from {city} 📰",
      label: "{city} news",
      href: "/news/{slug}",
      defaultAnswer: "Today's headlines from Kanpur and nearby cities 📰",
      defaultLabel: "News",
      defaultHref: "/news",
    },
    {
      id: "shopping",
      keywords: ["shopping", "shop", "market", "markets", "bazaar", "buy", "souvenir", "kharidari", "बाज़ार", "बाजार", "खरीदारी", "بازار", "خریداری"],
      answer: "Here's where to shop in {city} 🛍️",
      label: "Shopping in {city}",
      href: "/cities/{slug}#shop-title",
      cityHref: { kanpur: "/shopping" },
      defaultAnswer: "Leather from Jajmau, bangles from Gumti and plenty of bargains 🛍️",
      defaultLabel: "Shopping Streets",
      defaultHref: "/shopping",
    },
    {
      id: "reach",
      keywords: ["how to reach", "reach", "getting there", "train", "flight", "airport", "bus", "distance", "kaise pahunche", "kaise jaye", "kitni door", "कैसे पहुँचें", "दूरी", "کیسے پہنچیں", "فاصلہ"],
      answer: "Here's how to get from Kanpur to {city} 🚆",
      label: "Kanpur to {city}",
      href: "/cities/{slug}#getting-title",
      cityHref: { kanpur: "/#reach" },
      defaultAnswer: "Trains, roads and flights to Kanpur, plus distances to nearby cities 🚆",
      defaultLabel: "How to reach Kanpur",
      defaultHref: "/#reach",
    },
    {
      id: "itinerary",
      keywords: ["itinerary", "plan", "trip", "plan my trip", "day trip", "weekend", "2 days", "one day", "planner", "yojana", "योजना", "यात्रा", "سفر", "منصوبہ"],
      answer: "Here's a ready-made itinerary for {city} 🗺️",
      label: "{city} itinerary",
      href: "/cities/{slug}#itinerary",
      cityHref: { kanpur: "/tourism#planner" },
      defaultAnswer: "Our planner builds a day-by-day trip from Kanpur 🗺️",
      defaultLabel: "Plan your trip",
      defaultHref: "/tourism#planner",
    },
  ],
  topics: [
    { id: "greeting", keywords: ["hi", "hello", "hey", "namaste", "namaskar", "salaam", "salam", "hii", "helo", "नमस्ते", "सलाम", "سلام"], answer: "Namaste! 🙏 Ask me about places, stays, food, events or our blogs.", links: [] },
    { id: "thanks", keywords: ["thanks", "thank you", "thx", "dhanyavad", "shukriya", "धन्यवाद", "शुक्रिया", "شکریہ"], answer: "Happy to help! 😊 Anything else?", links: [] },
    { id: "blogs", keywords: ["blog", "blogs", "stories", "articles", "read", "kahani", "kahaani", "ब्लॉग", "कहानी", "بلاگ", "کہانی"], answer: "Our blogs have stories, food trails and histories from the city 📖", links: [{ label: "Read our blogs", href: "/blogs" }] },
    { id: "contact", keywords: ["contact", "contact us", "phone", "call", "email", "whatsapp", "feedback", "complaint", "query", "sampark", "संपर्क", "फ़ोन", "رابطہ", "فون"], answer: "You can call or WhatsApp us on +91 89775 25801, email kanpurkikahaani@gmail.com, or send us a message 📞", links: [{ label: "Contact & Feedback", href: "/contact" }, { label: "WhatsApp us", href: "https://wa.me/918977525801?text=Hi%20Kanpur%20Ki%20Kahaani!" }] },
    { id: "metro", keywords: ["metro", "kanpur metro", "metro map", "metro timing", "metro fare", "orange line", "blue line", "मेट्रो", "میٹرو"], answer: "Kanpur Metro's Orange Line runs from IIT Kanpur to Kanpur Central, 6 AM to 10 PM 🚇", links: [{ label: "Metro Lines guide", href: "/discover-stay/metro-lines" }] },
    { id: "campus", keywords: ["college", "colleges", "university", "campus", "student", "students", "iit", "hostel for students", "कॉलेज", "विश्वविद्यालय", "کالج"], answer: "Kanpur is a student city: IIT Kanpur, CSJMU, HBTU and more 🎓", links: [{ label: "Campus Life", href: "/discover-stay/campus" }] },
    { id: "festivals", keywords: ["festival", "festivals", "celebrations", "holi", "diwali", "tyohar", "त्योहार", "उत्सव", "تہوار"], answer: "From Ganga Mela to Dev Deepawali, here's how Kanpur celebrates 🪔", links: [{ label: "Celebrations", href: "/celebrations" }] },
    { id: "history", keywords: ["history", "heritage", "culture", "itihaas", "इतिहास", "संस्कृति", "تاریخ", "ثقافت"], answer: "Two thousand years of stories: ancient mounds, ghats, 1857 and the mills 🏛️", links: [{ label: "Culture & History", href: "/culture-history" }] },
    { id: "nearby", keywords: ["nearby cities", "nearby", "weekend trip", "near kanpur", "आसपास", "قریبی"], answer: "Lucknow, Agra, Prayagraj, Varanasi and Ayodhya are all a train ride away 🚆", links: [{ label: "Nearby Cities", href: "/nearby" }, { label: "Distances from Kanpur", href: "/guides/distances-from-kanpur" }] },
    { id: "outdoor", keywords: ["outdoor", "sports", "park", "parks", "cricket", "boating", "zoo", "खेल", "पार्क"], answer: "River mornings, forest trails and cricket at Green Park 🏏", links: [{ label: "Outdoor & Sports", href: "/outdoor-sports" }] },
    { id: "newsletter", keywords: ["newsletter", "subscribe", "updates", "daily updates", "email updates", "न्यूज़लेटर", "سبسکرائب"], answer: "Get new blogs and daily updates by email 💌", links: [{ label: "Daily Updates", href: "/updates" }, { label: "Subscribe", href: "/contact#newsletter" }] },
    { id: "playlist", keywords: ["music", "playlist", "songs", "spotify", "गाने", "گانے"], answer: "Our City Playlist is Kanpur on aux 🎧", links: [{ label: "City Playlist", href: "/playlist" }] },
    { id: "team", keywords: ["team", "who made", "about you", "about us", "टीम", "ٹیم"], answer: "We're seven people telling Kanpur's story 👋", links: [{ label: "Meet the Team", href: "/team" }] },
    ...topics,
  ],
};
writeFileSync(OUT, JSON.stringify(doc, null, 2) + "\n");
console.log(`${OUT}: ${doc.topics.length} topics, ${doc.intents.length} intents, ${doc.cities.length} cities`);
