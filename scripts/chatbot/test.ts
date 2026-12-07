/** npm run test:chatbot — the keyword bot understands typos, Hinglish and Hindi/Urdu, and always links somewhere real. */
import assert from "node:assert/strict";
import { reply } from "../../src/lib/chatbot";

const cases: [string, string, string?][] = [
  ["best hotels in agra", "stay:agra", "/discover-stay/accommodation?city=agra"],
  ["where to stay in banaras", "stay:varanasi", "/discover-stay/accommodation?city=varanasi"],
  ["hotls in lucknw", "stay:lucknow"],
  ["lucknow me kahan ruke", "stay:lucknow"],
  ["kanpur mein ghumne ki jagah", "places:kanpur", "/tourism"],
  ["places to visit in prayagraj", "places:prayagraj", "/cities/prayagraj#places-title"],
  ["allahabad mein khana", "food:prayagraj"],
  ["आगरा में होटल", "stay:agra"],
  ["ایودھیا میں ہوٹل", "stay:ayodhya"],
  ["weather kanpur", "weather:kanpur", "/weather?city=kanpur"],
  ["events in lucknow", "events:lucknow", "/events?city=lucknow"],
  ["thaggu ke laddu", "food-thaggu-ke-laddu"],
  ["moti jheel", "place-moti-jheel", "/tourism#moti-jheel"],
  ["metro timings", "metro"],
  ["contact", "contact", "/contact"],
  ["blogs", "blogs", "/blogs"],
  ["namaste", "greeting"],
  ["where to stay", "stay", "/discover-stay/accommodation"],
  ["varanasi", "city:varanasi", "/cities/varanasi"],
  ["qwertyuiop zxcv", "fallback", "/contact"],
];
let ok = 0;
for (const [q, match, href] of cases) {
  const r = reply(q);
  assert.equal(r.match, match, `"${q}" → ${r.match} (expected ${match})`);
  if (href) assert.ok(r.links.some((l) => l.href === href), `"${q}" should link ${href}, got ${r.links.map((l) => l.href)}`);
  assert.ok(r.links.length > 0 || r.match === "greeting" || r.match === "thanks", `"${q}" must include a link`);
  ok++;
}
console.log(`chatbot: ${ok}/${cases.length} questions matched`);
