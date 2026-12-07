/**
 * v16: ♡ Save + "My Saved" (this device), and reviews & ratings with moderation.
 */
import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

const db = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => {
  const c = new pg.Client({ host: process.env.PGHOST ?? "/var/lib/postgresql/kkk", port: Number(process.env.PGPORT ?? 54329), user: process.env.PGUSER ?? "postgres", database: process.env.PGDATABASE ?? "kkk_e2e" });
  await c.connect();
  try {
    return (await c.query(sql, args)).rows as T[];
  } finally {
    await c.end();
  }
};
const asLang = (lang: string) => ({
  cookies: [],
  origins: [{ origin: "http://localhost:3100", localStorage: [{ name: "kkk-lang", value: lang }, { name: "kkk-lang-prompted", value: "1" }, { name: "kkk-test-no-chat-popup", value: "1" }] }],
});
async function adminLogin(page: Page, next: string) {
  for (const password of ["Correct-Horse-Battery-9", "Brand-New-Pass-2026"]) {
    await page.goto(`/admin/login?next=${encodeURIComponent(next)}`);
    await page.fill("input[name=email]", "team@kanpurkikahaani.site");
    await page.fill("input[name=password]", password);
    await page.click('button:has-text("Sign in with email")');
    if (await page.waitForURL(`**${next}`, { timeout: 15000 }).then(() => true).catch(() => false)) return;
  }
  throw new Error("admin sign-in failed");
}
const visibleCount = (page: Page) => page.locator("[data-saved-count]:visible");

test.describe("♡ Save and My Saved", () => {
  test.use({ storageState: asLang("en") });

  test("save a place, food spot, stay, event and blog; grouped by type and city; remove; clear all", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/tourism");
    const heart = page.locator('[data-save-button="place:jk-temple"]');
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-saved-toast]")).toContainText("Saved: JK Temple");
    await expect(visibleCount(page)).toHaveText("1");

    await page.goto("/cities/agra");
    await page.locator('[data-save-button="place:taj-mahal"]').click();
    await page.goto("/food-nightlife");
    await page.locator("[data-save-button^='food:']").first().click();
    await page.goto("/discover-stay/accommodation");
    await page.locator("[data-save-button^='stay:']").first().click();
    await page.goto("/events");
    await page.locator("[data-save-button^='event:']").first().click();
    await page.goto("/blogs/navaratri-in-kanpur");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("button", { name: "Saved", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(visibleCount(page)).toHaveText("6");

    await page.locator("[data-saved-link]:visible").click();
    await expect(page).toHaveURL(/\/saved$/);
    await expect(page.locator("[data-saved-device-note]")).toContainText("Saved on this device");
    const groups = page.locator("[data-saved-group]");
    await expect(groups).toHaveCount(5);
    expect(await groups.evaluateAll((els) => els.map((e) => e.getAttribute("data-saved-group")))).toEqual(["place", "food", "stay", "event", "blog"]);
    // places: Kanpur first, then Agra
    expect(await page.locator('[data-saved-group="place"] [data-saved-city]').evaluateAll((els) => els.map((e) => e.getAttribute("data-saved-city")))).toEqual(["kanpur", "agra"]);
    // links go back to the item's card
    await expect(page.locator('[data-saved-item="place:taj-mahal"] a')).toHaveAttribute("href", "/cities/agra#taj-mahal");

    await page.locator('[data-saved-item="place:taj-mahal"] [data-saved-remove]').click();
    await expect(page.locator('[data-saved-item="place:taj-mahal"]')).toHaveCount(0);
    await expect(visibleCount(page)).toHaveText("5");

    page.once("dialog", (d) => d.accept());
    await page.locator("[data-saved-clear]").click();
    await expect(page.locator("[data-saved-empty]")).toBeVisible();
    await expect(visibleCount(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("share my list: a read-only link that someone else can open (and copy to their own list)", async ({ page, browser, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/tourism");
    await page.locator('[data-save-button="place:jk-temple"]').click();
    await page.locator('[data-save-button="place:moti-jheel"]').click();
    await page.goto("/saved");
    await page.locator("[data-saved-share]").click();
    await expect(page.locator("[data-saved-note]")).toContainText("read-only");
    const url = await page.locator("[data-saved-share-url]").inputValue();
    expect(url).toMatch(/\/saved\?list=[A-Za-z0-9_-]+$/);

    const other = await browser.newContext({ storageState: asLang("en") });
    const p2 = await other.newPage();
    await p2.goto(url.replace(/^https?:\/\/[^/]+/, ""));
    await expect(p2.locator('[data-saved-page="shared"]')).toBeVisible();
    await expect(p2.locator("[data-saved-item]")).toHaveCount(2);
    await expect(p2.locator("[data-saved-remove], [data-saved-clear], [data-saved-share]")).toHaveCount(0);
    await p2.locator("[data-saved-addall]").click();
    await expect(p2.locator("[data-saved-count]:visible")).toHaveText("2");
    // a tampered link can't inject script URLs
    const evil = Buffer.from(JSON.stringify([["p", "x", "Evil", "", "javascript:alert(1)"], ["p", "y", "Ok", "", "/tourism"]])).toString("base64url");
    await p2.goto(`/saved?list=${evil}`);
    await expect(p2.locator("[data-saved-item]")).toHaveCount(1);
    await other.close();
  });

  test("Urdu: My Saved is translated and right-to-left; heart works on mobile", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: asLang("ur"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/tourism");
    await page.locator('[data-save-button="place:jk-temple"]').click();
    await expect(page.locator("[data-saved-toast]")).toContainText("محفوظ ہو گیا");
    await page.goto("/saved");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("h1")).toContainText("میری محفوظ فہرست");
    await expect(page.locator('[data-saved-group="place"] h3')).toContainText("جگہیں");
    await ctx.close();
  });
});

test.describe("Reviews & ratings", () => {
  test.use({ storageState: asLang("en") });
  test.beforeAll(async () => {
    await db("delete from public.reviews");
  });

  const openReviews = async (page: Page, anchor: string) => {
    await page.locator(`#${anchor} [data-review-open]`).click();
    await expect(page.locator("[data-reviews-dialog]")).toBeVisible();
  };

  test("submit → pending (hidden) → admin approves → stars on card, breakdown, schema.org rating", async ({ page, browser }) => {
    await page.goto("/tourism");
    await openReviews(page, "jk-temple");
    await expect(page.locator("[data-reviews-empty]")).toContainText("No reviews yet");
    await page.locator("[data-review-write]").click();
    const form = page.locator("[data-review-form]");
    // validation: required fields + 20 characters minimum
    await form.locator("textarea").fill("Too short");
    await page.locator("[data-review-submit]").click();
    await expect(form).toContainText("Please choose a star rating.");
    await expect(form).toContainText("Please write at least 20 characters.");
    await expect(form).toContainText("Please enter your name");
    // fill properly
    await page.locator('[data-rating-star="4"]').click();
    await form.getByLabel("Name").fill("Asha Verma");
    await form.getByRole("textbox", { name: /^Email/ }).fill("Asha@Example.com");
    await form.getByLabel("Title").fill("Peaceful at dusk");
    await form.locator("textarea").fill("Beautiful marble temple, very calm in the evening. Go before the aarti.");
    await form.locator('input[type="month"]').fill("2026-11");
    await expect(page.locator("[data-review-newsletter]")).not.toBeChecked();
    await page.locator("[data-review-submit]").click();
    await expect(page.locator("[data-review-thanks]")).toContainText("Thank you for your review");

    const [row] = await db<{ status: string; email: string; rating: number; lang: string }>("select status, email, rating, lang from reviews where item_id = 'jk-temple'");
    expect(row).toMatchObject({ status: "pending", email: "asha@example.com", rating: 4, lang: "en" });
    // pending reviews are invisible to visitors
    const api = await (await page.request.get("/api/reviews?type=place&id=jk-temple")).json();
    expect(api.reviews).toHaveLength(0);
    expect(api.stats.count).toBe(0);
    // newsletter box unticked → not subscribed
    expect(await db("select 1 from subscribers where email = 'asha@example.com'")).toHaveLength(0);

    // same email again → one review per email per item
    await page.goto("/tourism");
    await openReviews(page, "jk-temple");
    await page.locator("[data-review-write]").click();
    await page.locator('[data-rating-star="5"]').click();
    await page.getByLabel("Name").fill("Asha V");
    await page.getByRole("textbox", { name: /^Email/ }).fill("asha@example.com");
    await page.locator("[data-review-form] textarea").fill("Second go at reviewing the same temple, should be refused.");
    await page.locator("[data-review-submit]").click();
    await expect(page.locator("[data-review-thanks]")).toContainText("already reviewed");

    // admin approves
    const admin = await browser.newContext();
    const ap = await admin.newPage();
    await adminLogin(ap, "/admin/reviews");
    const item = ap.locator("[data-admin-review]").filter({ hasText: "Asha Verma" });
    await expect(item).toContainText("asha@example.com");
    await item.locator("[data-approve]").click();
    await expect(ap.locator("[data-admin-review]").filter({ hasText: "Asha Verma" })).toHaveCount(0);
    await ap.locator('[data-tab="approved"]').click();
    await expect(ap.locator("[data-admin-review]").filter({ hasText: "Asha Verma" })).toBeVisible();
    await admin.close();

    await page.goto("/tourism");
    const summary = page.locator('[data-review-summary="place:jk-temple"]');
    await expect(summary.locator("[data-review-stars]")).toContainText("4.0");
    await expect(summary).toContainText("(1 reviews)");
    await openReviews(page, "jk-temple");
    await expect(page.locator('[data-breakdown-row="4"]')).toContainText("1");
    const rv = page.locator("[data-review]").first();
    await expect(rv).toContainText("Asha Verma");
    await expect(rv).toContainText("Peaceful at dusk");
    await expect(rv).toContainText("Visited November 2026");
    await expect(rv).not.toContainText("asha@example.com");
    // the email never reaches the browser
    expect(JSON.stringify(await (await page.request.get("/api/reviews?type=place&id=jk-temple")).json())).not.toContain("example.com");

    // schema.org AggregateRating in the page markup (page refreshed on approval)
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const rated = ld.join("\n");
    expect(rated).toContain('"aggregateRating"');
    expect(rated).toMatch(/"ratingValue":4,"reviewCount":1/);
  });

  test("sort, 5 at a time + Load more, helpful 👍 once per visitor, translate", async ({ page }) => {
    for (let i = 0; i < 7; i++) {
      await db(
        "insert into reviews (item_type, item_id, name, email, rating, body, status, lang, created_at) values ('place', 'moti-jheel', $1, $2, $3, $4, 'approved', $5, now() - ($6 || ' days')::interval)",
        [`Visitor ${i}`, `v${i}@example.com`, (i % 5) + 1, i === 0 ? "मोती झील पर शाम की सैर बहुत अच्छी लगी, साफ़ और शांत।" : `Review number ${i} about the lake promenade walk.`, i === 0 ? "hi" : "en", String(i)],
      );
    }
    await page.goto("/tourism");
    await expect(page.locator('[data-review-summary="place:moti-jheel"]')).toContainText("(7 reviews)");
    await openReviews(page, "moti-jheel");
    await expect(page.locator("[data-review]")).toHaveCount(5);
    await expect(page.locator("[data-review]").first()).toContainText("Visitor 0"); // newest first
    await page.locator("[data-review-more]").click();
    await expect(page.locator("[data-review]")).toHaveCount(7);
    await expect(page.locator("[data-review-more]")).toHaveCount(0);

    await page.locator("[data-review-sort]").selectOption("highest");
    await expect(page.locator("[data-review]").first()).toContainText("5 out of 5");
    await page.locator("[data-review-sort]").selectOption("lowest");
    await expect(page.locator("[data-review]").first()).toContainText("1 out of 5");

    // helpful: counts once
    const first = page.locator("[data-review]").first();
    const btn = first.locator("[data-review-helpful]");
    await expect(btn).toContainText("· 0");
    await btn.click();
    await expect(btn).toContainText("· 1");
    await expect(btn).toBeDisabled();
    const id = await first.getAttribute("data-review");
    const again = await (await page.request.post("/api/reviews/helpful", { data: { id }, headers: { "sec-fetch-site": "same-origin" } })).json();
    expect(again.helpful).toBe(1);

    // Hindi review shown as written; Translate gives a machine translation, "Show original" goes back
    await page.locator("[data-review-sort]").selectOption("newest");
    const hindi = page.locator("[data-review]").first();
    await expect(hindi.locator("[data-review-body]")).toContainText("मोती झील");
    await hindi.locator("[data-review-translate]").click();
    await expect(hindi).toContainText("Machine translation");
    await expect(hindi.locator("[data-review-body]")).not.toHaveText(/^मोती झील पर शाम की सैर बहुत अच्छी लगी, साफ़ और शांत।$/);
    await hindi.locator("[data-review-translate]").click();
    await expect(hindi.locator("[data-review-body]")).toHaveText("मोती झील पर शाम की सैर बहुत अच्छी लगी, साफ़ और शांत।");
    // English reviews have no Translate button for an English reader
    await expect(page.locator("[data-review]").nth(1).locator("[data-review-translate]")).toHaveCount(0);
  });

  test("spam protection: bad words, links, honeypot; newsletter tickbox joins the list; sample stays are closed", async ({ page }) => {
    const post = (data: Record<string, unknown>) => page.request.post("/api/reviews", { data: { type: "place", id: "nana-rao-park", name: "Ravi", email: "ravi@example.com", rating: 5, body: "A lovely green park with long shaded walks.", lang: "en", ...data }, headers: { "sec-fetch-site": "same-origin" } });
    let r = await post({ body: "This place is shit and the guards are rude to everyone." });
    expect(r.status()).toBe(400);
    expect((await r.json()).fields.body).toBe("badWords");
    r = await post({ body: "Great park! Book tickets at www.cheap-deals.xyz today please." });
    expect((await r.json()).fields.body).toBe("links");
    r = await post({ website: "http://spam.example" });
    expect(await r.json()).toEqual({ status: "pending" });
    expect(await db("select 1 from reviews where item_id = 'nana-rao-park'")).toHaveLength(0); // honeypot: nothing stored
    r = await post({ newsletter: true });
    expect(await r.json()).toEqual({ status: "pending" });
    expect(await db("select source from subscribers where email = 'ravi@example.com'")).toEqual([{ source: "review" }]);
    // unknown items are refused
    expect((await post({ id: "not-a-place" })).status()).toBe(404);

    // sample stays: reviews closed (no form), with an explanation
    await page.goto("/discover-stay/accommodation");
    const stay = page.locator("[data-stay]").first();
    await stay.locator("[data-review-open]").click();
    await expect(page.locator("[data-reviews-sample]")).toContainText("sample listing");
    await expect(page.locator("[data-review-write]")).toHaveCount(0);
    const stayId = await stay.getAttribute("data-stay");
    expect((await page.request.post("/api/reviews", { data: { type: "stay", id: stayId, name: "Ravi", email: "r2@example.com", rating: 5, body: "Pretending to review a sample hotel here." }, headers: { "sec-fetch-site": "same-origin" } })).status()).toBe(403);
  });

  test("Hindi and Urdu: the review UI is translated; a review stays in the language it was written in", async ({ browser }) => {
    for (const [lang, write, title] of [["hi", "समीक्षा लिखें", "समीक्षाएँ"], ["ur", "تبصرہ لکھیں", "تبصرے"]] as const) {
      const ctx = await browser.newContext({ storageState: asLang(lang) });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("/tourism");
      await page.locator("#moti-jheel [data-review-open]").click();
      const dlg = page.locator("[data-reviews-dialog]");
      await expect(dlg).toContainText(title);
      await expect(dlg.locator("[data-review-write]")).toHaveText(write);
      // an English review is shown in English, with a Translate button
      const en = dlg.locator("[data-review]").filter({ hasText: "Review number 1" });
      await expect(en).toBeVisible();
      await expect(en.locator("[data-review-translate]")).toBeVisible();
      if (lang === "ur") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      expect(errors).toEqual([]);
      await ctx.close();
    }
  });
});
