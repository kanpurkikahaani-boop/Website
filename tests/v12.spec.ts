/**
 * v12: Live Events tab, whole-site language switcher (en/hi/bho/ur), Discover & Stay + Metro Lines.
 * The events page reads the generated fixture (tests/support/make-events-fixture.mjs) in e2e.
 */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const fixture = JSON.parse(readFileSync("tests/.tmp/events-fixture.json", "utf8")) as {
  genres: { value: string }[];
  events: { id: string; city: string; genre: string; date: string; endDate?: string; offers: unknown[] }[];
};
const CITIES = ["kanpur", "lucknow", "agra", "prayagraj", "varanasi", "ayodhya"];
const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const upcoming = fixture.events.filter((e) => (e.endDate ?? e.date) >= todayIST());

const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
function range(when: string, today: string): [string, string] | null {
  const wd = new Date(`${today}T12:00:00Z`).getUTCDay();
  if (when === "week") return [today, addDays(today, wd === 0 ? 0 : 7 - wd)];
  if (when === "weekend") return wd === 6 ? [today, addDays(today, 1)] : wd === 0 ? [today, today] : [addDays(today, 6 - wd), addDays(today, 7 - wd)];
  if (when === "month") {
    const [y, m] = today.split("-").map(Number);
    return [today, `${today.slice(0, 7)}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`];
  }
  return null;
}

async function cards(page: Page) {
  return page.locator("[data-event-card]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-event-card")!, city: e.getAttribute("data-city")!, genre: e.getAttribute("data-genre")!, date: e.getAttribute("data-date")!, end: e.getAttribute("data-end")! })));
}

test.describe("Part A — Live Events", () => {
  test("lists only upcoming events, with posters, placeholders and booking buttons", async ({ page }) => {
    await page.goto("/events");
    await expect(page.locator("[data-event-card]")).toHaveCount(upcoming.length);
    await expect(page.locator('[data-event-card="t-past"]')).toHaveCount(0);
    await expect(page.locator("[data-events-count]")).toHaveText(`${upcoming.length} events`);

    // poster with alt text; placeholder poster carries the title
    const withPoster = page.locator('[data-event-card="t-kanpur-comedy"] img');
    await expect(withPoster).toHaveAttribute("alt", "Poster for Test Comedy Night");
    await expect(withPoster).toHaveAttribute("loading", "lazy");
    const ph = page.locator('[data-event-card="t-lucknow-music"] [data-poster="placeholder"] [role="img"]');
    await expect(ph).toHaveAttribute("aria-label", "Poster for Test Concert");
    await expect(ph).toContainText("Test Concert");
    await expect(page.locator('[data-event-card="t-lucknow-music"]')).toContainText("Free entry");
    await expect(page.locator('[data-event-card="t-kanpur-comedy"]')).toContainText("From ₹499");

    // two booking buttons per card, new tab + noopener; "Browse on" for city/category pages
    for (const c of await cards(page)) {
      const links = page.locator(`[data-event-card="${c.id}"] [data-book]`);
      await expect(links).toHaveCount(2);
      for (const a of await links.all()) {
        await expect(a).toHaveAttribute("target", "_blank");
        expect(await a.getAttribute("rel")).toContain("noopener");
        const href = (await a.getAttribute("href"))!;
        const browse = (await a.getAttribute("data-browse")) === "1";
        const platform = await a.getAttribute("data-book");
        expect(href).toMatch(platform === "bms" ? /^https:\/\/in\.bookmyshow\.com\// : /^https:\/\/www\.district\.in\//);
        await expect(a).toContainText(browse ? "Browse on" : "Book on");
      }
    }
    await expect(page.locator('[data-event-card="t-kanpur-comedy"] [data-book="bms"]')).toHaveText(/Book on BookMyShow/);
    await expect(page.locator('[data-event-card="t-lucknow-comedy-weekend"] [data-book="district"]')).toHaveText(/Browse on District/);
  });

  test("every city × genre combination filters correctly, with count and empty state", async ({ page }) => {
    await page.goto("/events");
    await expect(page.locator("[data-event-card]").first()).toBeVisible();
    for (const city of ["all", ...CITIES]) {
      for (const genre of ["all", ...fixture.genres.map((g) => g.value)]) {
        const qs = new URLSearchParams();
        if (city !== "all") qs.set("city", city);
        if (genre !== "all") qs.set("genre", genre);
        await page.goto(`/events${qs.size ? `?${qs}` : ""}`);
        const expected = upcoming.filter((e) => (city === "all" || e.city === city) && (genre === "all" || e.genre === genre));
        await expect(page.locator("[data-event-card]"), `${city} × ${genre}`).toHaveCount(expected.length);
        await expect(page.locator("[data-events-count]")).toHaveAttribute("data-events-count", String(expected.length));
        if (!expected.length) await expect(page.locator("[data-events-empty]")).toBeVisible();
      }
    }
  });

  test("date filters keep only events in range; filters combine", async ({ page }) => {
    const today = todayIST();
    for (const when of ["weekend", "week", "month"]) {
      for (const city of ["all", "kanpur", "lucknow"]) {
        await page.goto(`/events?when=${when}${city !== "all" ? `&city=${city}` : ""}`);
        await expect(page.locator(`[data-events-filters] button[data-value="${when}"]`)).toHaveAttribute("aria-pressed", "true");
        const r = range(when, today)!;
        const expected = upcoming.filter((e) => (city === "all" || e.city === city) && e.date <= r[1] && (e.endDate ?? e.date) >= r[0]);
        await expect(page.locator("[data-event-card]"), `${when} × ${city}`).toHaveCount(expected.length);
        for (const c of await cards(page)) expect(c.date <= r[1] && c.end >= r[0]).toBe(true);
      }
    }
  });

  test("filters live in the URL, Back steps through them, Reset clears them", async ({ page }) => {
    await page.goto("/events");
    const bar = page.locator("[data-events-filters]");
    await bar.getByRole("toolbar", { name: "City" }).getByRole("button", { name: "Lucknow" }).click();
    await expect(page).toHaveURL(/\?city=lucknow$/);
    await bar.getByRole("toolbar", { name: "Genre" }).getByRole("button", { name: "Comedy" }).click();
    await expect(page).toHaveURL(/city=lucknow&genre=comedy/);
    await expect(page.locator("[data-events-count]")).toHaveText("1 event in Lucknow · Comedy");
    await expect(bar.getByRole("button", { name: "Comedy" })).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(page).toHaveURL(/\?city=lucknow$/);
    await expect(page.locator("[data-event-card]")).toHaveCount(upcoming.filter((e) => e.city === "lucknow").length);
    await page.getByRole("button", { name: "Reset filters" }).first().click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.locator("[data-event-card]")).toHaveCount(upcoming.length);
    // shared link
    await page.goto("/events?city=lucknow&genre=comedy");
    await expect(page.locator("[data-event-card]")).toHaveCount(1);
    // keyboard: chips are buttons reachable by Tab and Enter
    await page.goto("/events");
    const chip = bar.getByRole("button", { name: "Varanasi" });
    await chip.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/city=varanasi/);
  });

  test("filter bar is sticky while scrolling", async ({ page }) => {
    await page.goto("/events");
    await page.evaluate(() => window.scrollTo(0, 1400));
    await page.waitForTimeout(300);
    const box = await page.locator("[data-events-filters]").boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(100); // under the sticky top bar (36px) + navbar (72px)
    expect(box!.y).toBeLessThan(120);
  });

  test("empty state offers reset and platform links", async ({ page }) => {
    await page.goto("/events?city=agra");
    const empty = page.locator("[data-events-empty]");
    await expect(empty).toContainText("Nothing matches these filters yet");
    await expect(empty.getByRole("link", { name: /Browse on BookMyShow/ })).toHaveAttribute("href", "https://in.bookmyshow.com/explore/events-agra");
    await expect(empty.getByRole("link", { name: /Browse on District/ })).toHaveAttribute("href", "https://www.district.in/events/");
    await empty.getByRole("button", { name: "Reset filters" }).click();
    await expect(page.locator("[data-event-card]")).toHaveCount(upcoming.length);
  });

  test("offers badge expands per platform; no badge without offers", async ({ page }) => {
    await page.goto("/events");
    const card = page.locator('[data-event-card="t-kanpur-comedy"]');
    const badge = card.locator("[data-offers-badge]");
    await expect(badge).toHaveText(/2 offers/);
    await expect(badge).toHaveAttribute("aria-expanded", "false");
    await badge.click();
    await expect(badge).toHaveAttribute("aria-expanded", "true");
    await expect(card).toContainText("BookMyShow");
    await expect(card).toContainText("TEST10");
    await expect(card).toContainText("Offers change often. Confirm on the booking site.");
    for (const id of upcoming.filter((e) => !e.offers.length).map((e) => e.id)) {
      await expect(page.locator(`[data-event-card="${id}"] [data-offers-badge]`)).toHaveCount(0);
    }
  });

  test("details modal opens from the card and closes with Escape", async ({ page }) => {
    await page.goto("/events");
    await page.locator('[data-event-card="t-kanpur-comedy"] h3 button').click();
    const dialog = page.locator('dialog[data-event-dialog="t-kanpur-comedy"]');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Test Comedy Night" })).toBeVisible();
    await expect(dialog).toContainText("Test listing.");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("phone layout: no sideways scroll at 360px, genre chips scroll inside their row", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, storageState: "tests/support/storage.json" });
    const page = await ctx.newPage();
    await page.goto("/events");
    await expect(page.locator("[data-event-card]").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const row = page.getByRole("toolbar", { name: "Genre" });
    await expect.poll(() => row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await ctx.close();
  });
});

test.describe("Part B — languages", () => {
  test("first visit: top-right card, choosing Hindi switches everything without reload and is remembered", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto("/");
    const card = page.locator("[data-lang-popup]");
    await expect(card).toBeVisible();
    await expect(card.getByText("Choose your language")).toBeVisible();
    const box = (await card.boundingBox())!;
    const vw = page.viewportSize()!.width;
    expect(box.x + box.width).toBeGreaterThan(vw - 40); // top-right corner
    expect(box.y).toBeLessThan(200);
    expect(box.width).toBeLessThan(400); // a card, not a full-screen modal
    for (const [code, label] of [["en", "English"], ["hi", "हिन्दी"], ["bho", "भोजपुरी"], ["ur", "اردو"]]) {
      await expect(card.locator(`[data-lang-option="${code}"]`)).toContainText(label);
    }
    await expect(card.locator("[data-lang-option]")).toHaveCount(4);
    // a marker on window survives an in-page switch (the ?lang= address update is not a reload)
    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await card.locator('[data-lang-option="hi"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.locator("header nav").getByRole("link", { name: "होम" })).toBeVisible();
    await expect(page.locator("footer")).toContainText("अक्सर पूछे जाने वाले सवाल");
    await expect(card).toBeHidden();
    expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
    await expect(page).toHaveURL(/lang=hi/);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.locator("[data-lang-popup]")).toHaveCount(0);
    await ctx.close();
  });

  test("closing the card keeps English and doesn't show it again", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto("/events");
    await page.locator("[data-lang-popup]").getByRole("button", { name: "Close" }).click();
    await page.reload();
    await expect(page.locator("[data-lang-popup]")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-IN");
    await ctx.close();
  });

  test("header globe switches to Urdu (RTL, Nastaliq, mirrored) and back", async ({ page }) => {
    await page.goto("/events");
    await page.getByRole("button", { name: "Change language" }).click();
    await page.locator('[data-lang-option="ur"]').first().click();
    const html = page.locator("html");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(html).toHaveAttribute("lang", "ur");
    await expect(page.locator("h1")).toHaveText("آنے والی تقریبات");
    const font = await page.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily);
    expect(font.toLowerCase()).toContain("nastaliq");
    const lh = await page.locator("h1").evaluate((el) => parseFloat(getComputedStyle(el).lineHeight) / parseFloat(getComputedStyle(el).fontSize));
    expect(lh).toBeGreaterThanOrEqual(1.8);
    // mirrored: logo on the right, globe on the left
    const logo = (await page.locator("header a[aria-label*='home']").boundingBox())!;
    const globe = (await page.locator("[data-lang-switcher]").boundingBox())!;
    expect(logo.x).toBeGreaterThan(globe.x);
    await expect(page.locator("[data-events-filters]")).toContainText("تمام شہر");
    await expect(page.locator('[data-event-card="t-kanpur-comedy"] [data-book="bms"]')).toContainText("BookMyShow پر بُک کریں");
    await page.getByRole("button", { name: "زبان تبدیل کریں" }).click();
    await page.locator('[data-lang-option="en"]').first().click();
    await expect(html).toHaveAttribute("dir", "ltr");
    await expect(page.locator("h1")).toHaveText("Upcoming Events");
  });

  for (const [lang, htmlLang, heading, filterAll] of [
    ["hi", "hi", "आगामी कार्यक्रम", "सभी शहर"],
    ["bho", "bho", "आवे वाला कार्यक्रम", "सगरी शहर"],
    ["ur", "ur", "آنے والی تقریبات", "تمام شہر"],
    ["en", "en-IN", "Upcoming Events", "All Cities"],
  ] as const) {
    test(`${lang}: events, metro guide, nav and footer translated; no raw keys; no overflow at 360px`, async ({ browser }) => {
      const ctx = await browser.newContext({
        viewport: { width: 360, height: 740 },
        storageState: { cookies: [], origins: [{ origin: "http://localhost:3100", localStorage: [{ name: "kkk-lang", value: lang }, { name: "kkk-lang-prompted", value: "1" }] }] },
      });
      const page = await ctx.newPage();
      await page.goto("/events");
      await expect(page.locator("html")).toHaveAttribute("lang", htmlLang);
      await expect(page.locator("h1")).toHaveText(heading);
      await expect(page.locator("[data-events-filters]")).toContainText(filterAll);
      for (const path of ["/events", "/discover-stay/metro-lines", "/discover-stay", "/"]) {
        await page.goto(path);
        await page.waitForLoadState("load");
        await page.waitForTimeout(400);
        const text = await page.locator("body").innerText();
        expect(text, `raw key on ${path}`).not.toMatch(/\b(nav|events|metro|pages|footer|common|home|lang|google|newsletter|discover|cities|topbar)\.[a-z][\w-]*\.?[\w-]*/);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow on ${path}`).toBeLessThanOrEqual(360);
      }
      if (lang === "hi" || lang === "bho") {
        const ff = await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily);
        expect(ff).toMatch(/Noto Sans Devanagari/i);
      }
      await ctx.close();
    });
  }

  test("newsletter popup never stacks on the first-visit language card", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator("[data-lang-popup]")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500);
    await expect(page.getByRole("dialog", { name: /stories in your inbox/ })).toHaveCount(0);
    await ctx.close();
  });
});

test.describe("Part C — Discover & Stay, Metro Lines", () => {
  test("old URLs redirect permanently", async ({ request }) => {
    for (const [from, to] of [["/accommodation", "/discover-stay/accommodation"], ["/campus", "/discover-stay/campus"], ["/stay-and-live", "/discover-stay/accommodation"], ["/discover-stay", "/discover-stay/accommodation"], ["/discover-stay/overview", "/discover-stay/accommodation"], ["/updates", "/events"], ["/metro", "/discover-stay/metro-lines"]]) {
      const r = await request.get(from, { maxRedirects: 0 });
      expect(r.status(), from).toBe(308);
      expect(r.headers()["location"]).toBe(to);
    }
  });

  test("renamed everywhere; Metro Lines in the desktop dropdown and the mobile menu", async ({ page, browser }) => {
    await page.goto("/discover-stay/accommodation");
    await expect(page).toHaveTitle(/Where to Stay in Kanpur/);
    await expect(page.locator("nav[aria-label='Breadcrumb']")).toContainText("Discover & Stay");
    expect(await page.content()).not.toContain("Stay &amp; Live");
    await page.locator("header").getByRole("button", { name: "Discover & Stay" }).click();
    await expect(page.locator("#nav-discover").getByRole("link", { name: "Metro Lines" })).toHaveAttribute("href", "/discover-stay/metro-lines");
    const ctx = await browser.newContext({ viewport: { width: 375, height: 760 }, storageState: "tests/support/storage.json" });
    const m = await ctx.newPage();
    await m.goto("/");
    await m.getByRole("button", { name: "Open menu" }).click();
    await m.locator("#mobile-menu").getByRole("button", { name: "Discover & Stay" }).click();
    await m.locator("#m-discover").getByRole("link", { name: "Metro Lines" }).click();
    await expect(m).toHaveURL(/\/discover-stay\/metro-lines$/);
    await ctx.close();
  });

  test("metro guide: stations, status, map, official link", async ({ page }) => {
    await page.goto("/discover-stay/metro-lines");
    const orange = page.locator('[data-line="orange"] [data-station]');
    await expect(orange).toHaveCount(21);
    await expect(page.locator('[data-line="orange"] [data-status="operational"]')).toHaveCount(14);
    await expect(page.locator('[data-line="orange"] [data-status="coming-soon"]')).toHaveCount(7);
    const names = await orange.evaluateAll((els) => els.map((e) => e.querySelector("summary span span")!.textContent));
    expect(names[0]).toBe("IIT Kanpur");
    expect(names[13]).toBe("Kanpur Central");
    expect(names[20]).toBe("Naubasta");
    await expect(page.locator('[data-line="blue"] [data-station]')).toHaveCount(6);
    await expect(page.locator('[data-line="blue"] [data-status="operational"]')).toHaveCount(0);
    await expect(page.locator("[data-metro-map] svg")).toBeVisible();
    await expect(page.locator("[data-metro-map] svg")).toContainText("Naubasta");
    await expect(page.getByText("Schematic map for travellers. Refer to the official UP Metro map for exact details.").first()).toBeVisible();
    const official = page.locator("[data-official-metro]").first();
    await expect(official).toHaveAttribute("href", "https://kanpur.upmetrorail.com/map");
    await expect(official).toHaveAttribute("target", "_blank");
    await expect(page.locator("[data-last-checked]")).toContainText("Last checked");
    await expect(page.locator("[data-route]")).toHaveCount(3);
  });

  test("map downloads: PNG, SVG and a print-to-PDF window", async ({ page }) => {
    await page.goto("/discover-stay/metro-lines");
    const [png] = await Promise.all([page.waitForEvent("download"), page.locator('[data-download="png"]').click()]);
    expect(png.suggestedFilename()).toBe("kanpur-metro-map.png");
    const pngBuf = readFileSync((await png.path())!);
    expect(pngBuf.subarray(1, 4).toString()).toBe("PNG");
    expect(pngBuf.length).toBeGreaterThan(20_000);
    const [svg] = await Promise.all([page.waitForEvent("download"), page.locator('[data-download="svg"]').click()]);
    expect(svg.suggestedFilename()).toBe("kanpur-metro-map.svg");
    const svgText = readFileSync((await svg.path())!, "utf8");
    expect(svgText).toContain("<svg");
    expect(svgText).toContain("Kanpur Central");
    const [popup] = await Promise.all([page.waitForEvent("popup"), page.locator('[data-download="pdf"]').click()]);
    await expect(popup.locator("svg")).toBeVisible();
    await popup.close();
  });

  test("every internal link from the guide resolves and lands on an existing card", async ({ page, request }) => {
    await page.goto("/discover-stay/metro-lines");
    const hrefs = [...new Set(await page.locator("[data-internal-link]").evaluateAll((els) => els.map((e) => e.getAttribute("href")!)))];
    expect(hrefs.length).toBeGreaterThan(10);
    for (const href of hrefs) {
      const [path, hash] = href.split("#");
      expect((await request.get(path)).status(), href).toBe(200);
      await page.goto(href);
      await expect(page.locator(`[id="${hash}"]`), href).toHaveCount(1);
    }
  });

  test("place cards show 'Nearest metro' and link back to the open station", async ({ page }) => {
    await page.goto("/tourism");
    const chip = page.locator("#moti-jheel [data-metro-chip]");
    await expect(chip).toContainText("Nearest metro: Moti Jheel (Orange Line)");
    await chip.click();
    await expect(page).toHaveURL(/\/discover-stay\/metro-lines#station-moti-jheel$/);
    await expect(page.locator("#station-moti-jheel")).toHaveAttribute("open", "");
    for (const [path, sel] of [["/shopping", "#naveen-market"], ["/discover-stay/campus", "#iit-kanpur"], ["/culture-history", "#jk-temple"], ["/outdoor-sports", "#moti-jheel-promenade"], ["/discover-stay/accommodation", "#kanpur-central-comfort"]]) {
      await page.goto(path);
      await expect(page.locator(`${sel} :is([data-metro-chip], [data-metro-link])`), path).toHaveCount(1);
    }
  });

  test("no 404s from links on the new pages", async ({ page, request }) => {
    const seen = new Set<string>();
    for (const p of ["/events", "/discover-stay", "/discover-stay/metro-lines", "/discover-stay/accommodation", "/discover-stay/campus"]) {
      await page.goto(p);
      const hrefs = await page.locator("a[href^='/']").evaluateAll((els) => els.map((e) => e.getAttribute("href")!.split("#")[0]));
      for (const h of hrefs) if (h && !seen.has(h)) seen.add(h);
    }
    for (const h of seen) {
      if (h.startsWith("/admin")) continue;
      expect((await request.get(h)).status(), h).toBeLessThan(400);
    }
  });

  test("accessibility basics: icon buttons labelled, focus ring visible", async ({ page }) => {
    await page.goto("/events");
    for (const b of await page.locator("header button, [data-events-filters] button").all()) {
      const name = (await b.getAttribute("aria-label")) ?? (await b.innerText()).trim();
      expect(name.length).toBeGreaterThan(0);
    }
    const chip = page.locator("[data-events-filters] button").first();
    await chip.focus();
    await page.keyboard.press("Tab");
    const shadow = await page.evaluate(() => getComputedStyle(document.activeElement!).boxShadow);
    expect(shadow).not.toBe("none");
  });
});
