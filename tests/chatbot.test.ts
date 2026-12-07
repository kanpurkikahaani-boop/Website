/**
 * Chatbot test: the 100 visitor questions, unseen paraphrases of each, off-topic questions,
 * every intent's own training phrases, chip round-trips, translations and a link checker.
 *
 *   npm run test:chatbot                  (matching only)
 *   npm run test:chatbot -- --links       (also checks every link/anchor on a running site;
 *                                          BASE=http://localhost:3100 by default)
 *
 * Writes reports/chatbot-test-results.md and reports/chatbot-missing-facts.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { knowledge, reply, LANGS, stayFilters, normalise, type BotReply } from "../src/lib/chatbot";
import { withLang } from "../src/i18n/url";

type Case = [n: number, question: string, match: string, href: string, paraphrases: string[]];

// prettier-ignore
const CASES: Case[] = [
  // A. General / trip planning
  [1, "What is Kanpur Ki Kahaani about?", "about-site", "/", ["what's this site about", "kanpur ki kahani kya hai bhai", "tell me about kanpur ki kahaani website"]],
  [2, "Which cities do you cover?", "which-cities", "/#beyond-title", ["which cities are covered", "kon kon se city hai", "cities you cover?"]],
  [3, "I have 5 days, which cities should I visit?", "five-days", "/nearby#circuits-title", ["5 days trip which cities", "paanch din hai kaun se shehar ghume", "what cities in 5 days"]],
  [4, "best time to visit UP?", "best-time-up", "/nearby#compare-title", ["best season to visit uttar pradesh", "up ghumne ka best time", "when is the best time to travel to up"]],
  [5, "Can you plan a weekend trip from Kanpur?", "weekend-trip", "/nearby#circuits-title", ["weekend trip from kanpur", "kanpr se weekend getaway", "plan weekend getaway from kanpur"]],
  [6, "Which city is best for a family trip?", "family-trip", "/nearby#compare-title", ["best city for family trip", "family ke sath kaha ghume", "family trip which city"]],
  [7, "is it safe for solo female travellers?", "solo-safety", "/contact#feedback", ["is it safe for women travelling alone", "solo female traveller safety", "safe for solo women travellers?"]],
  [8, "what's new on the site?", "whats-new", "/updates", ["whats new", "any latest updates", "site par kya naya hai"]],
  // B. Kanpur
  [9, "What are the top places to visit in Kanpur?", "places:kanpur", "/tourism#sights-title", ["places to visit in kanpur", "kanpur me ghumne ki jagah", "kanpr sightseeing"]],
  [10, "tell me about JK temple", "kanpur-jk-temple", "/tourism#jk-temple", ["jk mandir kanpur", "j k temple details", "जेके मंदिर के बारे में बताइए"]],
  [11, "what is Kanpur famous for", "kanpur-famous", "/#about-title", ["kanpur is famous for what", "kanpur kis cheez ke liye famous hai", "why is kanpur famous"]],
  [12, "any parks in kanpur for kids?", "kids-parks", "/tourism#nana-rao-park", ["parks for kids kanpur", "kanpur me bachon ke liye park", "kids friendly parks in kanpur"]],
  [13, "Allen Forest Zoo timings?", "kanpur-zoo", "/tourism#allen-forest-zoo", ["allen zoo timing", "kanpur zoo kab khulta hai", "allen forest zoo opening time"]],
  [14, "history of Kanpur", "kanpur-history", "/culture-history#timeline-title", ["kanpur history", "kanpur ka itihaas", "कानपुर का इतिहास बताइए"]],
  [15, "where to shop for leather goods in Kanpur", "kanpur-leather", "/shopping#jajmau-leather", ["leather shopping kanpur", "kanpur me leather ka saman kaha milega", "best leather market in kanpur"]],
  [16, "Bithoor kitna door hai Kanpur se?", "kanpur-bithoor", "/tourism#bithoor-ghats", ["distance from kanpur to bithoor", "bithur kitni dur hai", "how far bithoor"]],
  [17, "Ganga ghats in Kanpur?", "kanpur-ghats", "/tourism#bithoor-ghats", ["ghats in kanpur", "kanpur ke ganga ghat", "best ghat in kanpur"]],
  [18, "things to do in kanpur at night", "kanpur-night", "/food-nightlife#taste-title", ["kanpur nightlife", "raat ko kanpur me kya kare", "night out in kanpur"]],
  // C. Lucknow
  [19, "top things to do in Lucknow", "places:lucknow", "/cities/lucknow#places-title", ["lucknow sightseeing", "lakhnau me ghumne ki jagah", "places to visit lucknow"]],
  [20, "Bara Imambara details", "lucknow-bara-imambara", "/cities/lucknow#bara-imambara", ["bada imambara", "bara imambara lucknow info", "बड़ा इमामबाड़ा के बारे में"]],
  [21, "what is bhool bhulaiya", "lucknow-bhool-bhulaiya", "/cities/lucknow#bara-imambara", ["bhool bhulaiyaa", "bhulbhulaiya lucknow kya hai", "tell me about bhool bhulaiya"]],
  [22, "where to buy chikankari kurtas", "lucknow-chikankari", "/cities/lucknow#aminabad-chikankari", ["chikan kurta kahan milega", "best place for chikankari in lucknow", "चिकनकारी कहाँ से खरीदें"]],
  [23, "Hazratganj me kya karein?", "lucknow-hazratganj", "/cities/lucknow#hazratganj", ["what to do in hazratganj", "hazratganj lucknow things to do", "हज़रतगंज में क्या करें"]],
  [24, "Is Rumi Darwaza worth visiting", "lucknow-rumi-darwaza", "/cities/lucknow#rumi-darwaza", ["rumi darwaza worth it", "roomi darwaja", "should i visit rumi darwaza"]],
  [25, "lucknow one day itinerary", "itinerary:lucknow", "/cities/lucknow#itinerary", ["1 day in lucknow", "lucknow ek din ka plan", "lucknow itinery"]],
  [26, "Ambedkar park evening visit?", "lucknow-ambedkar-park", "/cities/lucknow#ambedkar-memorial-park", ["ambedkar park sham ko", "ambedkar memorial park at evening", "ambedkar park lucknow"]],
  [27, "lucknow nawabi culture", "lucknow-nawabi", "/cities/lucknow#about-title", ["nawabi culture of lucknow", "lucknow ki nawabi tehzeeb", "lakhnau nawabi"]],
  [28, "lucknow metro to charbagh station", "lucknow-metro", "/cities/lucknow#getting-title", ["metro to charbagh", "lucknow metro route", "लखनऊ मेट्रो चारबाग"]],
  // D. Agra
  [29, "Taj Mahal ticket price?", "agra-taj-tickets", "/cities/agra#taj-mahal", ["taj mehal ticket price", "taj mahal entry ticket kitne ka", "ताज महल का टिकट कितने का है"]],
  [30, "Is Taj Mahal open on Friday?", "agra-taj-friday", "/cities/agra#taj-mahal", ["taj mahal friday open?", "kya taj mahal shukravar ko khula hai", "taj open on fridays"]],
  [31, "best time to see taj mahal sunrise", "agra-taj-sunrise", "/cities/agra#taj-mahal", ["taj sunrise best time", "taj mahal at sunrise", "subah taj mahal kab dekhe"]],
  [32, "agra fort vs fatehpur sikri which is better", "agra-fort-vs-sikri", "/cities/agra#places-title", ["agra fort or fatehpur sikri", "fatehpur sikri vs agra fort", "should i visit agra fort or fatehpur sikri"]],
  [33, "Mehtab Bagh sunset view", "agra-mehtab-bagh", "/cities/agra#mehtab-bagh", ["mehtab bagh sunset", "sunset at mehtab bagh", "mehtab bag agra"]],
  [34, "what to buy in Agra", "agra-buy", "/cities/agra#shop-title", ["agra shopping", "agra me kya kharide", "souvenirs to buy in agra"]],
  [35, "agra petha shops", "agra-petha", "/cities/agra#agra-petha", ["petha shop in agra", "best petha agra", "आगरा का पेठा कहाँ मिलेगा"]],
  [36, "Can I do Agra in one day from Kanpur?", "agra-day-from-kanpur", "/cities/agra#itinerary", ["agra day trip from kanpur", "kanpur se agra ek din me", "is agra one day trip possible from kanpur"]],
  [37, "baby taj / itmad ud daulah", "agra-baby-taj", "/cities/agra#itmad-ud-daulah", ["baby taj", "itmad-ud-daula", "itimad ud daulah agra"]],
  [38, "agra heritage walk", "agra-heritage-walk", "/cities/agra#places-title", ["heritage walk agra", "walking tour in agra", "agra heritage walking tour"]],
  // E. Varanasi
  [39, "Ganga aarti timing at Dashashwamedh ghat", "varanasi-aarti", "/cities/varanasi#dashashwamedh-ghat", ["ganga arti time banaras", "dashashwamedh ghat aarti kab hoti hai", "गंगा आरती का समय वाराणसी"]],
  [40, "Kashi Vishwanath darshan process", "varanasi-kashi-vishwanath", "/cities/varanasi#kashi-vishwanath", ["how to do kashi vishwanath darshan", "kashi vishwanath mandir darshan kaise kare", "काशी विश्वनाथ दर्शन कैसे करें"]],
  [41, "how far is Sarnath from varanasi", "varanasi-sarnath", "/cities/varanasi#sarnath", ["sarnath distance from banaras", "varanasi se sarnath kitna door", "सारनाथ कितनी दूर है"]],
  [42, "boat ride in varanasi cost", "varanasi-boat", "/cities/varanasi#ghats-boat-ride", ["boat ride price banaras", "benaras me nav ki sawari kitne ki", "how much is a boat ride in varanasi"]],
  [43, "best ghats to visit", "varanasi-ghats", "/cities/varanasi#dashashwamedh-ghat", ["which ghats to visit in banaras", "famous ghats varanasi", "वाराणसी के प्रसिद्ध घाट"]],
  [44, "Banarasi saree where to buy", "varanasi-saree", "/cities/varanasi#banarasi-silk", ["where to buy banarasi sari", "banarasi silk saree shop", "बनारसी साड़ी कहाँ मिलेगी"]],
  [45, "can tourists go to manikarnika ghat", "varanasi-manikarnika", "/cities/varanasi#ghats-boat-ride", ["manikarnika ghat visit allowed", "can i visit manikarnika", "manikarnika ghat tourists"]],
  [46, "things to do in banaras in 2 days", "varanasi-2-days", "/cities/varanasi#itinerary", ["2 days varanasi itinerary", "banaras 2 din ka plan", "two days in benaras"]],
  [47, "Dev Deepawali kab hai?", "varanasi-dev-deepawali", "/celebrations#dev-deepawali", ["dev deepawali date", "when is dev deepawali", "देव दीपावली कब है"]],
  [48, "famous lassi shop in varanasi", "varanasi-lassi", "/cities/varanasi#food-title", ["best lassi in banaras", "varanasi lassi shop", "बनारस की लस्सी"]],
  // F. Prayagraj
  [49, "What is Triveni Sangam?", "prayagraj-sangam", "/cities/prayagraj#triveni-sangam", ["triveni sangam kya hai", "tell me about sangam allahabad", "त्रिवेणी संगम क्या है"]],
  [50, "When is the next Magh Mela?", "prayagraj-magh-mela", "/updates", ["magh mela kab hai", "next magh mela date", "माघ मेला कब लगेगा"]],
  [51, "places to visit in allahabad", "places:prayagraj", "/cities/prayagraj#places-title", ["prayagraj sightseeing", "allahbad me ghumne ki jagah", "what to see in prayagraj"]],
  [52, "Anand Bhawan visit", "prayagraj-anand-bhawan", "/cities/prayagraj#anand-bhawan", ["anand bhavan allahabad", "visiting anand bhawan", "आनंद भवन प्रयागराज"]],
  [53, "Kumbh mela information", "prayagraj-kumbh", "/cities/prayagraj#about-title", ["kumbh mela info", "kumbh kab lagega", "कुंभ मेला जानकारी"]],
  [54, "is Allahabad fort open for public?", "prayagraj-fort", "/cities/prayagraj#allahabad-fort", ["allahabad fort open to public", "prayagraj kila khula hai kya", "can we visit allahabad fort"]],
  [55, "boat ride to sangam", "prayagraj-sangam-boat", "/cities/prayagraj#triveni-sangam", ["sangam boat ride", "sangam tak naav", "boating at sangam allahabad"]],
  [56, "Khusro Bagh", "prayagraj-khusro-bagh", "/cities/prayagraj#khusro-bagh", ["khusrau bagh", "khusro bagh allahabad", "ख़ुसरो बाग़ प्रयागराज"]],
  // G. Ayodhya
  [57, "Ram Mandir darshan timings", "ayodhya-ram-mandir-timings", "/cities/ayodhya#ram-janmabhoomi-mandir", ["ram mandir timing", "ram mandir darshan kab hota hai", "राम मंदिर दर्शन का समय"]],
  [58, "how to reach ayodhya from lucknow", "ayodhya-from-lucknow", "/cities/ayodhya#getting-title", ["lucknow to ayodhya how to go", "lakhnau se ayodhya kaise jaye", "लखनऊ से अयोध्या कैसे पहुँचें"]],
  [59, "Hanuman Garhi", "ayodhya-hanuman-garhi", "/cities/ayodhya#hanuman-garhi", ["hanumangarhi ayodhya", "hanuman garhi temple", "हनुमान गढ़ी अयोध्या"]],
  [60, "Saryu aarti", "ayodhya-saryu-aarti", "/cities/ayodhya#saryu-aarti", ["sarayu aarti ayodhya", "saryu ghat arti", "सरयू आरती"]],
  [61, "Deepotsav Ayodhya dates", "ayodhya-deepotsav", "/updates", ["deepotsav date", "ayodhya deepotsav kab hai", "दीपोत्सव अयोध्या कब है"]],
  [62, "places to stay near Ram Mandir", "ayodhya-stay-ram-mandir", "/discover-stay/accommodation?city=ayodhya", ["hotel near ram mandir", "ram mandir ke paas rukne ki jagah", "राम मंदिर के पास होटल"]],
  [63, "is there a dress code for Ram Mandir?", "ayodhya-dress-code", "/cities/ayodhya#ram-janmabhoomi-mandir", ["ram mandir dress code", "what to wear ram mandir", "राम मंदिर में ड्रेस कोड"]],
  [64, "Ayodhya one day plan", "itinerary:ayodhya", "/cities/ayodhya#itinerary", ["ayodhya 1 day itinerary", "ayodhya ek din me kya dekhe", "ayodya one day trip"]],
  // H. Food
  [65, "what to eat in Kanpur", "food:kanpur", "/food-nightlife#taste-title", ["kanpur food", "kanpur me kya khaye", "kanpr famous food"]],
  [66, "best thaggu ke laddu shop", "kanpur-thaggu", "/food-nightlife#thaggu-ke-laddu", ["thaggu ke laddu kahan hai", "thagu laddoo kanpur", "ठग्गू के लड्डू"]],
  [67, "famous street food in lucknow", "food:lucknow", "/cities/lucknow#food-title", ["lucknow street food", "lakhnau ka famous khana", "लखनऊ का स्ट्रीट फ़ूड"]],
  [68, "where to eat tunday kababi", "lucknow-tunday", "/cities/lucknow#food-title", ["tunday kebab", "tunde ke kabab kahan hai", "tundey kababi lucknow"]],
  [69, "veg food in lucknow", "lucknow-veg", "/cities/lucknow#food-title", ["vegetarian food lucknow", "lucknow me veg khana", "pure veg lucknow"]],
  [70, "Banarasi paan kahan milega?", "varanasi-paan", "/cities/varanasi#food-title", ["where to get banarasi paan", "best paan in banaras", "बनारसी पान कहाँ मिलेगा"]],
  [71, "kachori sabzi breakfast varanasi", "varanasi-kachori", "/cities/varanasi#food-title", ["banaras breakfast kachori", "kachori sabji varanasi", "best breakfast in benaras"]],
  [72, "Agra mein khane ke liye kya famous hai?", "food:agra", "/cities/agra#food-title", ["agra famous food", "what to eat in agra", "आगरा में क्या खाएँ"]],
  [73, "pure veg restaurants in Ayodhya", "ayodhya-veg", "/cities/ayodhya#food-title", ["veg food ayodhya", "ayodhya me shakahari khana", "vegetarian restaurants ayodhya"]],
  [74, "Prayagraj street food", "food:prayagraj", "/cities/prayagraj#food-title", ["allahabad street food", "prayagraj me kya khaye", "प्रयागराज का खाना"]],
  // I. Accommodation
  [75, "hotels in agra near taj", "stay:agra", "/discover-stay/accommodation?city=agra", ["agra hotels", "hotels agra", "आगरा में होटल"]],
  [76, "budget stay in varanasi under 2000", "stay:varanasi", "/discover-stay/accommodation?city=varanasi&max=2000", ["cheap hotel in banaras under 2000", "varanasi hotel 2000 se kam", "budget hotels varanasi below 2000"]],
  [77, "service apartment in Lucknow", "stay:lucknow", "/discover-stay/accommodation?city=lucknow&types=Service%20Apartment", ["serviced apartment lucknow", "lucknow service apartments", "service apartment lakhnau"]],
  [78, "resort in Kanpur for a weekend", "stay:kanpur", "/discover-stay/accommodation?city=kanpur&types=Resort", ["kanpur resort", "weekend resort near kanpur", "resorts in kanpr"]],
  [79, "villa for family in Lucknow", "stay:lucknow", "/discover-stay/accommodation?city=lucknow&types=Villa", ["lucknow villa", "family villa lucknow", "villa stay in lakhnau"]],
  [80, "stay near Kanpur Central station", "stay-kanpur-central", "/discover-stay/accommodation?city=kanpur", ["hotel near kanpur central", "kanpur central station ke paas hotel", "hotels near cnb station"]],
  [81, "any hotel offers right now?", "stay-offers", "/discover-stay/accommodation#offers", ["hotel offers", "any discount on hotels", "koi hotel offer hai"]],
  [82, "how do I book a hotel?", "stay-how-to-book", "/discover-stay/accommodation", ["how to book hotel", "hotel booking kaise kare", "can i book a stay"]],
  [83, "hotels in prayagraj during magh mela", "stay-magh-mela", "/discover-stay/accommodation?city=prayagraj", ["magh mela hotels", "stay in allahabad during magh mela", "magh mela me prayagraj hotel"]],
  [84, "ghat facing hotel in banaras", "stay-ghat-varanasi", "/discover-stay/accommodation?city=varanasi", ["hotel near ghat varanasi", "river view hotel banaras", "ghat ke paas hotel benaras"]],
  // J. Getting around
  [85, "nearest airport to Kanpur", "kanpur-airport", "/#reach-title", ["kanpur airport", "kanpur ka airport kahan hai", "कानपुर एयरपोर्ट"]],
  [86, "how to go from Lucknow to Kanpur", "lucknow-to-kanpur", "/cities/lucknow#getting-title", ["lucknow to kanpur", "lakhnau se kanpur kaise jaye", "लखनऊ से कानपुर कैसे जाएँ"]],
  [87, "is there metro in kanpur", "kanpur-metro", "/discover-stay/metro-lines", ["kanpur metro", "kanpur me metro hai kya", "कानपुर मेट्रो"]],
  [88, "Agra to Varanasi train", "agra-to-varanasi-train", "/cities/varanasi#getting-title", ["train from agra to banaras", "agra se varanasi train", "agra to varanasi trains"]],
  [89, "how do I get around Varanasi", "varanasi-getting-around", "/cities/varanasi#getting-title", ["local transport in banaras", "getting around varanasi", "banaras me kaise ghume"]],
  [90, "Ayodhya airport name", "ayodhya-airport", "/cities/ayodhya#getting-title", ["ayodhya airport", "airport in ayodhya", "अयोध्या एयरपोर्ट का नाम"]],
  // K. Blogs, audio & language
  [91, "show me your latest blog", "latest-blog", "/blogs", ["latest blog post", "new blogs", "naya blog dikhao"]],
  [92, "any blog about Lucknow food?", "blog-lucknow-food", "/blogs?city=lucknow&category=food", ["lucknow food blog", "blog on lucknow food", "lucknow ke khane par koi blog"]],
  [93, "can I listen to the blogs?", "listen-blogs", "/blogs", ["listen to blogs", "audio blogs", "kya blog sun sakte hai"]],
  [94, "Hindi mein website dekh sakte hain?", "lang-hindi", "?lang=hi", ["website in hindi", "hindi me dikhao", "change to hindi"]],
  [95, "how do I change language to Urdu", "lang-urdu", "?lang=ur", ["urdu me website", "switch to urdu", "change language urdu"]],
  [96, "can I write a guest blog for you?", "guest-blog", "/contact#feedback", ["guest post", "i want to write a blog for you", "can i contribute a blog"]],
  // L. Contact, newsletter & saved
  [97, "what is your contact number", "contact", "/contact", ["contact number", "phone number", "aapka whatsapp number"]],
  [98, "I want to give feedback", "feedback", "/contact#feedback", ["feedback", "send feedback", "mujhe feedback dena hai"]],
  [99, "how do I subscribe / unsubscribe from the newsletter?", "newsletter", "/contact#newsletter", ["subscribe newsletter", "how to unsubscribe", "newsletter kaise join kare"]],
  [100, "where are my saved places?", "saved-places", "/saved", ["my saved list", "show my saved items", "मेरी सेव की हुई जगहें"]],
];

const OFF_TOPIC = [
  "what's the weather today", "will it rain tomorrow in lucknow", "india vs australia cricket score", "ipl match today", "tell me a joke",
  "hotels in delhi", "places to visit in mumbai", "goa beaches", "bitcoin price", "who won the election",
  "write my homework", "best movie this week", "petrol price today", "jaipur trip plan", "आज मौसम कैसा है",
];

// Typos and short forms visitors really type (counted with the paraphrases)
const TYPOS: [string, string][] = [
  ["best hotls in agra", "stay:agra"], ["taj mehal timings", "agra-taj-timings"], ["kanpr hotels", "stay:kanpur"], ["benaras ghats", "varanasi-ghats"],
  ["allahabad sangam", "prayagraj-sangam"], ["lucknw food", "food:lucknow"], ["itenary for agra", "itinerary:agra"], ["varansi hotels", "stay:varanasi"],
  ["hotels agra", "stay:agra"], ["ayodya ram mandir timing", "ayodhya-ram-mandir-timings"], ["imambara", "lucknow-bara-imambara"], ["thagu laddu", "kanpur-thaggu"],
];

// Target sections from the visitor questions that the site doesn't have (the bot links the closest page)
const PAGES_TO_CREATE: [string, string][] = [
  ["Travel tips / safety page (solo & women travellers)", "Q7 links to the Contact form for now"],
  ["Itinerary blog posts (5-day multi-city, Lucknow / Varanasi / Ayodhya in a day)", "Q3, Q25, Q46, Q64 use /nearby#circuits-title and each city's #itinerary section"],
  ["'Getting around' section on each city page (autos, e-rickshaws, Lucknow Metro incl. Charbagh)", "Q28, Q89 link to #getting-title, which only covers getting there from Kanpur"],
  ["Kanpur 'Getting there' section that also covers arriving from Lucknow", "Q86 links to /cities/lucknow#getting-title (Kanpur ↔ Lucknow facts live there); Q85 uses the home page #reach-title"],
  ["Travel between the nearby cities (e.g. Agra → Varanasi, Lucknow → Ayodhya)", "Q58, Q88: the site only lists journeys from Kanpur"],
  ["An events/festivals section on each city page (Magh Mela, Kumbh, Deepotsav, Dev Deepawali with dates)", "Q47, Q50, Q53, Q61 link to /celebrations or Daily Updates"],
  ["Agra heritage walk", "Q38 links to /cities/agra#places-title"],
  ["Named eateries and shops (Tunday Kababi, petha, lassi and paan shops)", "Q35, Q48, Q68, Q70 link to the city's food section"],
];

// Ask-for-the-city when it matters
const ASK_CITY: [string, string][] = [
  ["best hotels?", "ask:stay"], ["where to stay", "ask:stay"], ["what to eat", "ask:food"], ["places to visit", "ask:places"],
];

const linkOf = (r: BotReply) => r.link?.href ?? "";
const failures: string[] = [];
function check(label: string, ok: boolean, detail: string) {
  if (!ok) failures.push(`✗ ${label} — ${detail}`);
  return ok;
}

// 1. Original 100 questions
let origPass = 0;
for (const [n, q, match, href] of CASES) {
  const r = reply(q);
  if (check(`Q${n} "${q}"`, r.match === match && linkOf(r) === href, `got ${r.match} → ${linkOf(r)} (want ${match} → ${href})`)) origPass++;
}
// 2. Unseen paraphrases
let paraPass = 0,
  paraAll = 0;
const paraFails: string[] = [];
for (const [n, , match, href, paras] of CASES) {
  for (const p of paras) {
    paraAll++;
    const r = reply(p);
    if (r.match === match && linkOf(r) === href) paraPass++;
    else paraFails.push(`Q${n} "${p}" → ${r.match} ${linkOf(r)} (want ${match})`);
  }
}
for (const [p, match] of TYPOS) {
  paraAll++;
  const r = reply(p);
  if (r.match === match) paraPass++;
  else paraFails.push(`typo "${p}" → ${r.match} (want ${match})`);
}
// 3. Training phrases → their own intent
let trainPass = 0,
  trainAll = 0;
const trainFails: string[] = [];
for (const i of knowledge.intents) {
  for (const p of i.phrases) {
    trainAll++;
    const r = reply(p);
    if (r.match === i.id) trainPass++;
    else trainFails.push(`${i.id}: "${p}" → ${r.match}`);
  }
}
for (const ci of knowledge.cityIntents) {
  for (const c of knowledge.cities) {
    for (const p of ci.phrases) {
      if (ci.id === "travel" && c.slug === "kanpur" && p.includes("kanpur")) continue; // "kanpur to Kanpur"
      trainAll++;
      const q = p.replace(/\{city\}/g, c.name.en);
      const r = reply(q);
      const want = reply(`${ci.phrases[0].replace(/\{city\}/g, c.name.en)}`);
      // a hand-written intent for the same city and page is just as right ("kanpur to Lucknow" → lucknow-to-kanpur)
      if (r.match === `${ci.id}:${c.slug}` || (knowledge.intents.some((i) => i.id === r.match && i.city) && r.link?.href.split("#")[0] === want.link?.href.split("#")[0])) trainPass++;
      else trainFails.push(`${ci.id}:${c.slug}: "${q}" → ${r.match}`);
    }
  }
}
// 4. Off-topic
let offPass = 0;
for (const q of OFF_TOPIC) {
  const r = reply(q);
  if (check(`off-topic "${q}"`, r.match === "fallback", `got ${r.match} → ${linkOf(r)}`)) offPass++;
}
// 5. Missing city → follow-up with city chips; answering with a city completes it
let askPass = 0;
for (const [q, want] of ASK_CITY) {
  const r = reply(q);
  const ok = r.match === want && r.chips.length === 6 && !!r.pending;
  const r2 = ok ? reply("agra", { pending: r.pending }) : null;
  if (check(`ask-city "${q}"`, ok && !!r2 && r2.match === `${want.slice(4)}:agra`, `got ${r.match}, then ${r2?.match}`)) askPass++;
}
// 6. Chips: every chip's query must lead to the reply its label promises (not the fallback)
let chipPass = 0,
  chipAll = 0;
for (const [, q] of CASES) {
  for (const c of reply(q).chips) {
    chipAll++;
    const r = reply(c.query);
    if (check(`chip "${c.query}" (from "${q}")`, r.match !== "fallback", `got ${r.match}`)) chipPass++;
  }
}
// 7. Every answer, label and chip in 4 languages (Hindi/Bhojpuri in Devanagari, Urdu in Urdu script)
let langFail = 0;
const DEV = /[ऀ-ॿ]/,
  ARB = /[؀-ۿ]/;
const allL = [
  ...knowledge.intents.flatMap((i) => [[i.id, i.answer], [i.id + " label", i.link.label]] as const),
  ...knowledge.cityIntents.flatMap((i) => [[i.id, i.answer], [i.id + " label", i.link.label]] as const),
  ...Object.entries(knowledge.ui),
  ...knowledge.chips.map((c) => [c.query, c.label] as const),
];
for (const [id, l] of allL) {
  for (const lang of LANGS) if (!l[lang]?.trim()) langFail += check(`${id} ${lang}`, false, "missing translation") ? 0 : 1;
  if (!DEV.test(l.hi) || !DEV.test(l.bho)) langFail += check(`${id} hi/bho`, false, "not in Devanagari") ? 0 : 1;
  if (!ARB.test(l.ur)) langFail += check(`${id} ur`, false, "not in Urdu script") ? 0 : 1;
}
// Reply format: every answer has a link button and 2–3 related chips
for (const [n, q] of CASES) {
  const r = reply(q);
  check(`Q${n} format`, !!r.link && r.chips.length >= 2 && r.chips.length <= 3, `${r.chips.length} chips, link ${r.link?.href}`);
}
// Links keep the language
check("withLang keeps ?lang", withLang("/cities/agra#taj-mahal", "hi") === "/cities/agra?lang=hi#taj-mahal", withLang("/cities/agra#taj-mahal", "hi"));
check("stay filters", (({ max, types }) => max === 2000 && types.join() === "Villa")(stayFilters(normalise("budget hotel under 2000 villa"))), JSON.stringify(stayFilters("budget hotel under 2000 villa")));

// 8. Link checker (optional: needs a running site)
const linkFails: string[] = [];
let linkCount = 0;
async function checkLinks() {
  const BASE = process.env.BASE ?? "http://localhost:3100";
  const hrefs = new Set<string>();
  for (const i of knowledge.intents) if (!i.link.setLang) hrefs.add(i.link.href);
  for (const c of knowledge.cities) Object.values(c.anchors).forEach((h) => hrefs.add(h));
  for (const it of knowledge.items) hrefs.add(it.href);
  hrefs.add("/contact");
  hrefs.add("/weather");
  const pages = new Map<string, Promise<{ status: number; html: string }>>();
  const get = (path: string) => {
    if (!pages.has(path)) pages.set(path, fetch(BASE + path, { redirect: "follow" }).then(async (r) => ({ status: r.status, html: await r.text() })));
    return pages.get(path)!;
  };
  for (const href of [...hrefs].sort()) {
    linkCount++;
    const [pathQuery, anchor] = href.split("#");
    const res = await get(pathQuery).catch((e) => ({ status: 0, html: String(e) }));
    if (res.status !== 200) {
      if (href === "/saved" && process.env.ALLOW_SAVED !== "0") {
        linkFails.push(`(allowed until Task 3) ${href} → ${res.status}`);
        continue;
      }
      linkFails.push(`${href} → HTTP ${res.status}`);
      failures.push(`✗ link ${href} → HTTP ${res.status}`);
      continue;
    }
    if (anchor && !new RegExp(`id="${anchor}"`).test(res.html) && !(await renderedHasId(BASE + pathQuery, anchor))) {
      linkFails.push(`${href} → #${anchor} not found`);
      failures.push(`✗ link ${href} → #${anchor} not found`);
    }
  }
  await browser?.close();
}

// Sections drawn in the browser (e.g. the Nightlife tab of Food & Nightlife) aren't in the server HTML:
// open those pages in a real browser and look for the anchor there.
let browser: import("playwright").Browser | undefined;
async function renderedHasId(url: string, id: string) {
  const { chromium } = await import("playwright");
  browser ??= await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.goto(url, { waitUntil: "networkidle" });
    return (await page.locator(`[id="${id}"]`).count()) > 0;
  } finally {
    await page.close();
  }
}

async function main() {
  const withLinks = process.argv.includes("--links");
  if (withLinks) await checkLinks();
  const pct = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`;
  const lines = [
    `# Chatbot test results`,
    ``,
    `| Check | Result |`,
    `| --- | --- |`,
    `| 100 visitor questions | **${origPass}/${CASES.length}** (${pct(origPass, CASES.length)}) |`,
    `| Unseen paraphrases + typos (Hinglish, Hindi script) | **${paraPass}/${paraAll}** (${pct(paraPass, paraAll)}) |`,
    `| Training phrases (intents × cities) | ${trainPass}/${trainAll} (${pct(trainPass, trainAll)}) |`,
    `| Off-topic → polite fallback | **${offPass}/${OFF_TOPIC.length}** |`,
    `| Missing city → asks with city chips | ${askPass}/${ASK_CITY.length} |`,
    `| Chips lead to an answer | ${chipPass}/${chipAll} |`,
    `| Translations (en/hi/bho/ur, right script) | ${langFail ? `${langFail} problems` : "all present"} |`,
    `| Links/anchors exist on the site | ${withLinks ? `${linkCount - linkFails.filter((l) => !l.startsWith("(allowed")).length}/${linkCount}` : "not run (use --links)"} |`,
    ``,
    paraFails.length ? `## Paraphrases that missed\n\n${paraFails.map((f) => `- ${f}`).join("\n")}\n` : "",
    trainFails.length ? `## Training phrases that missed\n\n${trainFails.map((f) => `- ${f}`).join("\n")}\n` : "",
    linkFails.length ? `## Link notes\n\n${linkFails.map((f) => `- ${f}`).join("\n")}\n` : "",
  ];
  mkdirSync("reports", { recursive: true });
  writeFileSync("reports/chatbot-test-results.md", lines.join("\n"));
  const missing = knowledge.intents.filter((i) => i.missing);
  writeFileSync(
    "reports/chatbot-missing-facts.md",
    [
      "# Facts the chatbot needs that the site doesn't have yet",
      "",
      "The bot says honestly that it doesn't know these and links the closest page. Add them to the site, then update the intent's answer in `src/data/chatbot-knowledge.json` and remove its `missing` note.",
      "",
      "| Question (intent) | Missing fact | Bot currently links to |",
      "| --- | --- | --- |",
      ...missing.map((i) => `| ${i.phrases[0]} (\`${i.id}\`) | ${i.missing} | \`${i.link.href}\` |`),
      "",
      "## Pages / sections to create",
      "",
      "The questions below link to the closest page that exists today. A dedicated page or section would let the bot link straight to the answer:",
      "",
      ...PAGES_TO_CREATE.map(([what, why]) => `- **${what}** — ${why}`),
      "",
    ].join("\n"),
  );
  console.log(lines.slice(2, 12).join("\n"));
  if (paraFails.length) console.log(`\nParaphrase misses:\n  ${paraFails.join("\n  ")}`);
  if (trainFails.length) console.log(`\nTraining misses (${trainFails.length}):\n  ${trainFails.slice(0, 60).join("\n  ")}`);
  if (failures.length) console.log(`\n${failures.length} failures:\n  ${failures.join("\n  ")}`);
  const ok = origPass === CASES.length && paraPass / paraAll >= 0.95 && offPass === OFF_TOPIC.length && !failures.length;
  console.log(ok ? "\nPASS" : "\nFAIL");
  process.exit(ok ? 0 : 1);
}
void main();
