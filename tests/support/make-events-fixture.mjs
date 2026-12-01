// Writes tests/.tmp/events-fixture.json: test-only events dated relative to today (India time),
// so the date filters always have something to find. Used via KKK_EVENTS_FIXTURE (tests/support/e2e.env).
// The URLs here are placeholders for tests and never appear on the real site.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const add = (n) => {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const wd = new Date(`${today}T12:00:00Z`).getUTCDay();
const saturday = add(wd === 6 ? 0 : wd === 0 ? 6 : 6 - wd);
const { genres } = JSON.parse(readFileSync("src/data/events.json", "utf8"));
const base = { language: null, priceFrom: 499, shortDescription: "Test listing.", offers: [], lastVerified: today };
const ev = (o) => ({ ...base, ...o });
const events = [
  ev({ id: "t-kanpur-comedy", title: "Test Comedy Night", genre: "comedy", city: "kanpur", venue: "Test Hall, Civil Lines", date: add(1), time: "19:30", posterImage: "https://cdn.district.in/assets/events/publisher/event_cover_image_vertical/01M5PWQD8QG1GW322NW2WEVSDP.png", bookMyShowUrl: "https://in.bookmyshow.com/events/test-comedy-night/ET00000001", districtUrl: "https://www.district.in/events/test-comedy-night-buy-tickets", offers: [{ platform: "BookMyShow", text: "10% off with a test card", code: "TEST10", validTill: add(5) }, { platform: "District", text: "Flat ₹50 off", }] }),
  ev({ id: "t-lucknow-comedy-weekend", title: "Weekend Laughs", genre: "comedy", city: "lucknow", venue: "Test Club", date: saturday, time: "18:00", posterImage: null, bookMyShowUrl: "https://in.bookmyshow.com/explore/events-lucknow", districtUrl: "https://www.district.in/events/" }),
  ev({ id: "t-lucknow-music", title: "Test Concert", genre: "music", city: "lucknow", venue: "Test Stadium", date: add(20), time: "17:00", priceFrom: 0, posterImage: null, bookMyShowUrl: "https://in.bookmyshow.com/explore/events-lucknow", districtUrl: "https://www.district.in/events/test-concert-buy-tickets" }),
  ev({ id: "t-varanasi-spiritual", title: "Test Ganga Evening", genre: "spiritual", city: "varanasi", venue: "Test Ghat", date: add(40), time: "18:00", sample: true, posterImage: null, bookMyShowUrl: "https://in.bookmyshow.com/explore/events-varanasi", districtUrl: "https://www.district.in/events/" }),
  ev({ id: "t-kanpur-workshop-ongoing", title: "Ongoing Pottery Week", genre: "workshops", city: "kanpur", venue: "Test Studio", date: add(-1), endDate: add(2), time: "11:00", posterImage: null, bookMyShowUrl: "https://in.bookmyshow.com/explore/events-kanpur", districtUrl: "https://www.district.in/events/test-pottery-buy-tickets" }),
  ev({ id: "t-past", title: "Yesterday's Show", genre: "music", city: "kanpur", venue: "Test Hall", date: add(-2), endDate: add(-1), time: "18:00", posterImage: null, bookMyShowUrl: "https://in.bookmyshow.com/explore/events-kanpur", districtUrl: "https://www.district.in/events/" }),
];
mkdirSync("tests/.tmp", { recursive: true });
writeFileSync("tests/.tmp/events-fixture.json", JSON.stringify({ genres, events }, null, 2));
console.log(`events fixture: ${events.length} events, today ${today}, saturday ${saturday}`);
