/**
 * GA4: live-domain only, one gtag.js tag, one page_view per page (first load + each in-app
 * navigation, never on ?lang= rewrites), nothing on admin pages, ?ga_debug=1 → debug_mode.
 *
 * The browser maps the live hostname to the local server, so the domain check passes. gtag.js is
 * stubbed (an empty script; the sandbox has no Google access), so dataLayer keeps every queued
 * command and we can read exactly what would be sent.
 */
import { expect, test, type Page } from "@playwright/test";

const LIVE = "http://www.kanpurkikahaani.site:3100";
const ID = "G-9ETCEQM9X7";

const state = (lang: string) => ({
  cookies: [],
  origins: [LIVE, "http://localhost:3100"].map((origin) => ({
    origin,
    localStorage: [{ name: "kkk-lang", value: lang }, { name: "kkk-lang-prompted", value: "1" }, { name: "kkk-test-no-chat-popup", value: "1" }],
  })),
});

test.use({
  storageState: state("en"),
  launchOptions: { args: ["--host-resolver-rules=MAP www.kanpurkikahaani.site 127.0.0.1"] },
});

async function stubGtag(page: Page) {
  const loads: string[] = [];
  await page.route("https://www.googletagmanager.com/**", (r) => {
    loads.push(r.request().url());
    return r.fulfill({ contentType: "text/javascript", body: "/* gtag stub */" });
  });
  await page.route(/google-analytics\.com/, (r) => r.fulfill({ status: 204 }));
  return loads;
}

type Cmd = unknown[];
const dataLayer = (page: Page) => page.evaluate(() => ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((a) => Array.from(a)) as Cmd[]);
const pageViews = async (page: Page) =>
  (await dataLayer(page)).filter((c) => c[0] === "event" && c[1] === "page_view").map((c) => c[2] as { page_location: string; page_path: string; page_title: string });

test("live domain: one tag, config without auto page views, one page_view per navigation", async ({ page }) => {
  const loads = await stubGtag(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(`${LIVE}/?utm_source=newsletter&utm_medium=email`);
  await expect.poll(() => pageViews(page).then((v) => v.length)).toBe(1);
  const dl = await dataLayer(page);
  expect(dl[0][0]).toBe("js");
  expect(dl[1]).toEqual(["config", ID, { send_page_view: false }]);
  const [first] = await pageViews(page);
  expect(first.page_location).toBe(`${LIVE}/?utm_source=newsletter&utm_medium=email`);
  expect(first.page_path).toBe("/?utm_source=newsletter&utm_medium=email");
  expect(first.page_title).toBe(await page.title());
  expect(loads).toEqual([`https://www.googletagmanager.com/gtag/js?id=${ID}`]);

  // In-app navigation → exactly one more page_view, with the new page's title.
  await page.locator('header a[href="/blogs"]').first().click();
  await expect(page).toHaveURL(/\/blogs$/);
  await expect.poll(() => pageViews(page).then((v) => v.length)).toBe(2);
  const second = (await pageViews(page))[1];
  expect(second.page_path).toBe("/blogs");
  expect(second.page_title).toBe(await page.title());
  expect(second.page_title).not.toBe(first.page_title);

  await page.locator('a[href^="/blogs/"][href$="navaratri-in-kanpur"]').first().click();
  await expect.poll(() => pageViews(page).then((v) => v.map((p) => p.page_path))).toEqual(["/?utm_source=newsletter&utm_medium=email", "/blogs", "/blogs/navaratri-in-kanpur"]);

  // Back button is a page change too.
  await page.goBack();
  await expect.poll(() => pageViews(page).then((v) => v.length)).toBe(4);
  await page.waitForTimeout(1500);
  expect(await pageViews(page)).toHaveLength(4);

  await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(1);
  expect(loads).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("Hindi visitor: ?lang=hi is kept in the URL and the rewrite is not a second page view", async ({ page }) => {
  await stubGtag(page);
  await page.context().addInitScript(() => localStorage.setItem("kkk-lang", "hi"));
  await page.goto(`${LIVE}/cities/agra`);
  await expect(page).toHaveURL(/lang=hi/);
  await page.waitForTimeout(1500);
  const views = await pageViews(page);
  expect(views).toHaveLength(1);
  expect(views[0].page_location).toContain("lang=hi");
});

test("?ga_debug=1 turns on debug_mode; unsubscribe tokens never reach GA", async ({ page }) => {
  await stubGtag(page);
  await page.goto(`${LIVE}/?ga_debug=1`);
  await expect.poll(() => dataLayer(page).then((d) => d.find((c) => c[0] === "config"))).toEqual(["config", ID, { send_page_view: false, debug_mode: true }]);

  await page.goto(`${LIVE}/unsubscribe?token=secret-abc&list=news`);
  await expect.poll(() => pageViews(page).then((v) => v.length)).toBe(1);
  const [v] = await pageViews(page);
  expect(v.page_location).not.toContain("secret-abc");
  expect(v.page_location).toContain("list=news");
});

test("no GA on admin pages, nor on localhost", async ({ page }) => {
  const loads = await stubGtag(page);
  await page.goto(`${LIVE}/admin/login`);
  await page.waitForTimeout(1500);
  expect(loads).toEqual([]);
  expect(await dataLayer(page)).toEqual([]);

  await page.goto("http://localhost:3100/");
  await page.waitForTimeout(1500);
  expect(loads).toEqual([]);
  await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0);
});

test("key actions are sent as GA4 events with their parameters", async ({ page }) => {
  await stubGtag(page);
  const events = async (name: string) =>
    (await dataLayer(page)).filter((c) => c[0] === "event" && c[1] === name).map((c) => c[2] as Record<string, unknown>);
  // Stop tel:/mailto:/WhatsApp links from leaving the page; our listener still sees the click first.
  const holdLinks = () => page.evaluate(() => window.addEventListener("click", (e) => (e.target as Element).closest?.('a[href^="tel:"], a[href^="mailto:"], a[href*="wa.me"], a[data-book]') && e.preventDefault()));

  await page.goto(`${LIVE}/discover-stay/accommodation`);
  await expect.poll(() => pageViews(page).then((v) => v.length)).toBe(1);
  await holdLinks();

  await page.locator(".kio-launcher").click();
  await expect.poll(() => events("chatbot_open")).toEqual([{ auto: false }]);
  await page.locator("[data-chat-input]").fill("best hotels in agra");
  await page.locator("[data-chat-input]").press("Enter");
  await expect.poll(() => events("chatbot_question").then((e) => e.length)).toBe(1);
  const [q] = await events("chatbot_question");
  expect(q.question_length).toBe(19);
  expect(JSON.stringify(q)).not.toContain("best hotels"); // the text itself is never sent
  await page.keyboard.press("Escape");

  await page.locator('[data-book="booking"]').first().click();
  await expect.poll(() => events("booking_partner_click").then((e) => e[0]?.partner)).toBe("booking.com");
  expect((await events("booking_partner_click"))[0].city).toBeTruthy();

  await page.locator("[data-save-button]").first().click();
  await expect.poll(() => events("save_item").then((e) => e.length)).toBe(1);
  expect(Object.keys((await events("save_item"))[0]).sort()).toEqual(["city", "item_id", "item_type"]);

  // The site publishes no phone number any more, so phone/WhatsApp links (e.g. in a blog post) are added here to test the tracking.
  await page.evaluate(() => {
    for (const href of ["tel:+910000000000", "https://wa.me/910000000000"]) {
      const a = document.createElement("a");
      a.href = href;
      a.textContent = "test link";
      document.querySelector("main")!.append(a);
    }
  });
  for (const [sel, method] of [['a[href^="tel:"]', "phone"], ['a[href^="mailto:"]', "email"], ['a[href^="https://wa.me/"]', "whatsapp"]] as const) {
    await page.locator(sel).first().dispatchEvent("click");
    await expect.poll(() => events("contact_link_click").then((e) => e.map((x) => x.method))).toContain(method);
  }

  await page.locator("[data-lang-switcher]").click();
  await page.locator('[data-lang-option="ur"]').first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect.poll(() => events("language_change")).toEqual([{ language: "ur", from: "header" }]);
  await page.waitForTimeout(1500);
  expect(await pageViews(page)).toHaveLength(1); // switching language is not a page view
});
