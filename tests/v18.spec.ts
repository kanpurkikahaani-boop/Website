/**
 * v18: meta title, no cite box, Kio chatbot + mascot, Daily Updates and Discover & Stay Overview
 * removed (with redirects), view counts on blog cards, Blogs → Travel Experiences, new photos.
 */
import { expect, test } from "@playwright/test";

const asLang = (lang: string) => ({
  cookies: [],
  origins: [{ origin: "http://localhost:3100", localStorage: [{ name: "kkk-lang", value: lang }, { name: "kkk-lang-prompted", value: "1" }, { name: "kkk-test-no-chat-popup", value: "1" }] }],
});
test.use({ storageState: asLang("en") });

const TITLE = "Kanpur Tourism Guide - Places to Visit, Food & Itineraries";

test("1. home title, og:title and twitter:title", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(TITLE);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", TITLE);
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", TITLE);
});

test("5 + 9. Kio: name, greeting, mascot on launcher, header and messages; no status line", async ({ page }) => {
  await page.goto("/");
  const launcher = page.locator(".kio-launcher");
  await expect(launcher).toHaveAttribute("aria-label", /Kio/);
  await expect(launcher.locator("svg")).toHaveCount(1);
  await launcher.click();
  const panel = page.locator("[data-chat-panel]");
  await expect(panel.locator("[data-chat-title]")).toHaveText("Kio");
  await expect(panel.getByRole("img", { name: "Kio, our Sarus crane mascot" }).first()).toBeVisible();
  await expect(panel).toContainText("Hi, I'm Kio!");
  await expect(panel.locator("[data-kio-avatar]").first()).toBeVisible();
  await expect(page.getByText("Usually replies instantly")).toHaveCount(0);
});

test("6 + 7. removed tabs redirect; nav no longer lists them", async ({ page, request }) => {
  for (const [from, to] of [["/updates", "/events"], ["/discover-stay", "/discover-stay/accommodation"], ["/discover-stay/overview", "/discover-stay/accommodation"]]) {
    const r = await request.get(from, { maxRedirects: 0 });
    expect(r.status(), from).toBe(308);
    expect(r.headers().location, from).toMatch(new RegExp(`${to}$`));
  }
  await page.goto("/events");
  await expect(page.locator('a[href="/updates"]')).toHaveCount(0);
  await expect(page.locator('a[href="/discover-stay"]')).toHaveCount(0);
  await expect(page.locator('a[href="/discover-stay/overview"]')).toHaveCount(0);
});

test("4. Travel Experiences subtab: cards with author, date, cover, views, sample badge; post page", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/blogs");
  const tabs = page.locator("[data-blog-subtabs]");
  await expect(tabs.getByRole("link", { name: "Stories" })).toHaveAttribute("aria-current", "page");
  // Main list leaves Travel Experiences out.
  await expect(page.locator('a[href^="/blogs/sample-"]')).toHaveCount(0);
  await tabs.getByRole("link", { name: "Travel Experiences" }).click();
  await expect(page).toHaveURL(/\/blogs\/travel-experiences$/);
  await expect(page.locator("h1")).toHaveText("Travel Experiences");
  const cards = page.locator("[data-travel-grid] > li");
  await expect(cards).toHaveCount(3);
  await expect(page.locator("[data-sample-note]")).toBeVisible();
  const first = cards.first();
  await expect(first.locator("[data-sample-badge]")).toContainText("Sample post");
  await expect(first).toContainText("By Kanpur Ki Kahaani team");
  await expect(first.locator("[data-views-chip]")).toContainText(/\d+ views?/);
  await expect(first.locator("img")).toHaveAttribute("alt", /.+/);
  await first.locator("a").first().click();
  await expect(page).toHaveURL(/\/blogs\/sample-/);
  await expect(page.locator("[data-sample-banner]")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("navigation", { name: /breadcrumb/i }).getByRole("link", { name: "Travel Experiences" })).toBeVisible();
  expect(errors.filter((e) => !/open-meteo|google|Failed to load resource/.test(e))).toEqual([]);
});

test("4. Hindi labels on the Travel Experiences page", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: asLang("hi") });
  const page = await ctx.newPage();
  await page.goto("/blogs/travel-experiences");
  await expect(page.locator("h1")).toHaveText("यात्रा अनुभव");
  await expect(page.locator("[data-blog-subtabs]")).toContainText("कहानियाँ");
  await expect(page.locator("[data-sample-badge]").first()).toContainText("नमूना");
  await ctx.close();
});

test("4. sample posts stay out of RSS and the sitemap; reserved slug", async ({ request }) => {
  const rss = await (await request.get("/rss.xml")).text();
  expect(rss).not.toContain("/blogs/sample-");
  const map = await (await request.get("/sitemap.xml")).text();
  expect(map).not.toContain("/blogs/sample-");
  expect(map).toContain("/blogs/travel-experiences");
  const old = await request.get("/blogs?category=travel-experiences", { maxRedirects: 0 });
  expect([307, 308]).toContain(old.status());
});

test("8. view counts on blog cards (eye icon + N views)", async ({ page }) => {
  await page.goto("/blogs");
  const chip = page.locator("[data-views-chip]").first();
  await expect(chip).toContainText(/\d+ views?/);
  await expect(chip.locator("svg")).toHaveCount(1);
});

test("3. no cite box anywhere", async ({ page }) => {
  for (const p of ["/celebrations", "/nearby", "/culture-history", "/guides/distances-from-kanpur"]) {
    await page.goto(p);
    await expect(page.getByText(/quote it with a link back/i)).toHaveCount(0);
  }
});

test("10. new photos load in their slots (no fallback tile, real alt text)", async ({ page }) => {
  const checks: [string, RegExp][] = [
    ["/", /block-print/i],
    ["/", /jhumka/i],
    ["/tourism", /Sangrahalaya/],
    ["/outdoor-sports", /Green Park Stadium/],
    ["/celebrations", /diyas/i],
    ["/cities/agra", /Taj Mahal, Agra, seen/],
    ["/cities/lucknow", /Bara Imambara/],
  ];
  for (const [path, alt] of checks) {
    await page.goto(path);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    // Scroll the whole page so lazy images load, then check the photo with this alt text decoded.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
    });
    await expect
      .poll(() => page.evaluate((src) => [...document.images].some((i) => new RegExp(src[0], src[1]).test(i.alt) && i.complete && i.naturalWidth > 0), [alt.source, alt.flags]), { message: `${path} ${alt}`, timeout: 10_000 })
      .toBe(true);
  }
});

// The team flow (public link → sign in → add/edit/delete a Travel Experience) is in admin.spec.ts,
// before that file changes the test password and turns on 2-step sign-in.

test("8. card counts are live: read a story, go back to the list, the card shows the new total", async ({ browser, request }) => {
  const ctx = await browser.newContext({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    storageState: asLang("en"),
  });
  const page = await ctx.newPage();
  // A story that has a card on the (5-minute cached) home page.
  await page.goto("/");
  const homeCard = page.locator("li").filter({ has: page.locator("[data-views-chip]") }).filter({ has: page.locator('a[href^="/blogs/"]') }).first();
  const href = (await homeCard.locator('a[href^="/blogs/"]').first().getAttribute("href"))!;
  const slug = href.split("/")[2];
  const base = (await (await request.get(`/api/views/${slug}`)).json()).views as number;
  await expect(homeCard.locator("[data-views-chip]")).toContainText(`${base} view`);
  await page.goto("/blogs");
  const listChip = page.locator("li, div.relative").filter({ has: page.locator(`a[href="${href}"]`) }).locator("[data-views-chip]").first();
  await expect(listChip).toContainText(`${base} view`);
  // Read it (a new visitor: counted), then go back to both lists.
  await page.goto(href);
  await expect(page.getByTestId("view-badge")).toContainText(`${base + 1} view`);
  await page.goto("/blogs");
  await expect(listChip).toContainText(`${base + 1} view`);
  await page.goto("/");
  await expect(page.locator("li").filter({ has: page.locator(`a[href="${href}"]`) }).locator("[data-views-chip]").first()).toContainText(`${base + 1} view`);
  // The batch endpoint only reads.
  const batch = await (await request.get(`/api/views?slugs=${slug},not-a-post`)).json();
  expect(batch.views[slug]).toBe(base + 1);
  expect(batch.views["not-a-post"]).toBeUndefined();
  await ctx.close();
});
