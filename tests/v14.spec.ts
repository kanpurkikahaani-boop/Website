/**
 * v14: chatbot, contact & feedback, email marketing, full translation, blog audiobook.
 */
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import pg from "pg";

const FRESH = { cookies: [], origins: [{ origin: "http://localhost:3100", localStorage: [{ name: "kkk-lang-prompted", value: "1" }] }] };

async function freshPage(ctx: BrowserContext) {
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_|favicon/.test(m.text()) && errors.push(m.text()));
  return { page, errors };
}
const ask = async (page: Page, q: string) => {
  await page.locator("[data-chat-input]").fill(q);
  await page.locator("[data-chat-input]").press("Enter");
  await expect(page.locator("[data-chat-typing]")).toHaveCount(0, { timeout: 5000 });
};

test.describe("1. Chatbot", () => {
  for (const width of [1280, 375]) {
    test(`pops up once, answers with links, keeps the chat across pages, resets on reload (${width}px)`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 820 }, storageState: FRESH });
      const { page, errors } = await freshPage(ctx);
      await page.goto("/");
      const panel = page.locator("[data-chat-panel]");
      await expect(panel).toHaveCount(0);
      await expect(panel).toBeVisible({ timeout: 6000 }); // auto-opens after ~3 s
      await expect(panel).toContainText("Hey, what can I help you with?");
      await expect(panel.locator("[data-chat-chips] button")).toHaveCount(5);
      if (width === 375) {
        const box = (await panel.boundingBox())!;
        expect(Math.round(box.y)).toBe(108); // below the sticky header: its icons stay visible
        expect(box.width).toBe(375);
      }
      // quick reply chip
      await panel.locator("[data-chat-chips] button", { hasText: "Where to stay" }).click();
      await expect(panel.locator('[data-chat-msg="user"]').last()).toContainText("where to stay");
      await expect(panel.locator('[data-chat-msg="bot"]').last()).toContainText("stays");
      // free text with a typo + a city → link to the filtered page
      await ask(page, "best hotls in agra");
      const link = panel.locator('[data-chat-link="/discover-stay/accommodation?city=agra"]').last();
      await expect(link).toContainText("View stays in Agra");
      const count = await panel.locator("[data-chat-msg]").count();
      await link.click();
      await expect(page).toHaveURL(/\/discover-stay\/accommodation\?city=agra/);
      await expect(page.locator("[data-city-select]")).toHaveValue("agra");
      // conversation continues on the new page
      await expect(page.locator("[data-chat-panel]")).toBeVisible();
      await expect(page.locator("[data-chat-msg]")).toHaveCount(count);
      // full page load (not a reload) keeps it too
      await page.goto("/events");
      await expect(page.locator("[data-chat-msg]")).toHaveCount(count);
      // no auto-pop again this session: minimise, move on, it stays closed
      await page.locator("[data-chat-minimise]").click();
      await page.goto("/tourism");
      await page.waitForTimeout(3800);
      await expect(page.locator("[data-chat-panel]")).toHaveCount(0);
      // a reload starts fresh
      await page.locator("[data-chat-button]").click();
      await expect(page.locator("[data-chat-msg]")).toHaveCount(count);
      await page.reload();
      await page.locator("[data-chat-button]").click();
      await expect(page.locator("[data-chat-msg]")).toHaveCount(1);
      await expect(page.locator("[data-chat-panel]")).toContainText("Hey, what can I help you with?");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test("no match: polite reply, closest topics as chips, Contact link", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-chat-button]").click();
    await ask(page, "xyzzy plugh");
    const last = page.locator('[data-chat-msg="bot"]').last();
    await expect(last).toContainText("Sorry");
    await expect(last.locator('[data-chat-link="/contact"]')).toBeVisible();
    await expect(page.locator("[data-chat-chips] button").first()).toBeVisible();
  });

  test("a new tab starts a new conversation", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: "tests/support/storage.json" });
    const a = await ctx.newPage();
    await a.goto("/");
    await a.locator("[data-chat-button]").click();
    await ask(a, "metro");
    const b = await ctx.newPage();
    await b.goto("/");
    await b.locator("[data-chat-button]").click();
    await expect(b.locator("[data-chat-msg]")).toHaveCount(1);
    await ctx.close();
  });
});

// ───────────────────────── 2. Contact & Feedback ─────────────────────────
const FAKE = "http://127.0.0.1:54400";
const db = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => {
  const c = new pg.Client({ host: process.env.PGHOST ?? "/var/lib/postgresql/kkk", port: Number(process.env.PGPORT ?? 54329), user: process.env.PGUSER ?? "postgres", database: process.env.PGDATABASE ?? "kkk_e2e" });
  await c.connect();
  try {
    return (await c.query(sql, args)).rows as T[];
  } finally {
    await c.end();
  }
};
type Mail = { to: { email: string }[]; subject: string; htmlContent: string; replyTo?: { email: string }; headers?: Record<string, string> };
const mails = async () => (await (await fetch(`${FAKE}/__control/emails`)).json()) as Mail[];
const clearMails = () => fetch(`${FAKE}/__control/emails`, { method: "DELETE" });

test.describe("2. Contact & Feedback", () => {
  test.describe.configure({ mode: "serial" });
  const who = `visitor${Date.now()}@example.com`;

  test("Contact tab in the menu; details, WhatsApp and email links", async ({ page }) => {
    await page.goto("/");
    await page.locator("header nav").getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.locator("h1")).toHaveText("Contact & Feedback");
    const details = page.locator("main [data-contact-details]");
    await expect(details.locator('[data-contact="phone"]')).toHaveAttribute("href", "tel:+918977525801");
    await expect(details.locator('[data-contact="whatsapp"]')).toHaveAttribute("href", "https://wa.me/918977525801?text=Hi%20Kanpur%20Ki%20Kahaani!");
    await expect(details.locator('[data-contact="email"]')).toHaveAttribute("href", "mailto:kanpurkikahaani@gmail.com");
  });

  test("footer on every page: contact block, socials incl. Substack, newsletter box", async ({ page }) => {
    for (const path of ["/", "/events", "/discover-stay/accommodation", "/blogs"]) {
      await page.goto(path);
      const f = page.locator("footer");
      await expect(f.locator('[data-contact="phone"]'), path).toHaveAttribute("href", "tel:+918977525801");
      await expect(f.locator('[data-contact="email"]')).toHaveAttribute("href", "mailto:kanpurkikahaani@gmail.com");
      await expect(f.locator('a[href="https://open.substack.com/pub/kanpurkikahaani"]')).toHaveCount(1);
      await expect(f.locator('[data-newsletter-mini="footer"]')).toBeVisible();
      await expect(f.locator("[data-footer-contact]")).toHaveAttribute("href", "/contact");
    }
  });

  test("validation: clear errors for invalid fields", async ({ page }) => {
    await page.goto("/contact");
    const form = page.locator("[data-contact-form]");
    await form.locator('[name="email"]').fill("not-an-email");
    await form.locator('[name="phone"]').fill("12345");
    await form.locator("[data-contact-submit]").click();
    await expect(form.locator('[data-error="name"]')).toHaveText("Please enter your full name.");
    await expect(form.locator('[data-error="email"]')).toHaveText("Please enter a valid email address.");
    await expect(form.locator('[data-error="phone"]')).toContainText("valid Indian mobile number");
    await expect(form.locator('[data-error="message"]')).toBeVisible();
    await expect(form.locator('[name="name"]')).toBeFocused();
  });

  test("submit: thank-you, cleared form, email to the inbox, saved, subscribed with double opt-in", async ({ page }) => {
    await clearMails();
    await page.goto("/contact");
    const form = page.locator("[data-contact-form]");
    await expect(form).toContainText("By submitting, you'll also receive our blog posts and daily updates. You can unsubscribe anytime.");
    await form.locator('[name="name"]').fill("Asha Verma");
    await form.locator('[name="email"]').fill(who);
    await form.locator('[name="phone"]').fill("+91 98765 43210");
    await form.locator('[name="kind"]').selectOption("suggestion");
    await form.locator('[name="message"]').fill("Please add more about Bithoor's ghats!");
    await form.locator("[data-contact-submit]").click();
    await expect(page.locator("[data-contact-success]")).toContainText("Thank you");
    await expect(form.locator('[name="name"]')).toHaveValue("");
    await expect(form.locator('[name="message"]')).toHaveValue("");

    const sent = await mails();
    const owner = sent.find((m) => m.to[0].email === "owner@kanpurkikahaani.test")!;
    expect(owner.subject).toContain("[Suggestion] Asha Verma");
    expect(owner.replyTo?.email).toBe(who);
    expect(owner.htmlContent).toContain("Bithoor");
    const confirm = sent.find((m) => m.to[0].email === who)!;
    expect(confirm.subject).toContain("confirm");
    expect(confirm.htmlContent).toContain("Unsubscribe");
    expect(confirm.headers?.["List-Unsubscribe"]).toContain("/unsubscribe?email=");

    const rows = await db("select kind, phone, emailed_at from contact_messages where email = $1", [who]);
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe("suggestion");
    expect(rows[0].emailed_at).not.toBeNull();
    const subs = await db("select source, confirmed_at from subscribers where email = $1", [who]);
    expect(subs).toHaveLength(1);
    expect(subs[0].source).toBe("contact");
    expect(subs[0].confirmed_at).toBeNull();

    // the confirmation link confirms the address
    const link = confirm.htmlContent.match(/href="([^"]*\/subscribe\/confirm\?[^"]+)"/)![1].replace(/&amp;/g, "&");
    const u = new URL(link);
    await page.goto(`${u.pathname}${u.search}`);
    await expect(page.locator('[data-confirm="ok"]')).toContainText("You're subscribed!");
    expect((await db("select confirmed_at from subscribers where email = $1", [who]))[0].confirmed_at).not.toBeNull();
  });

  test("same email again: no duplicate subscriber, no second confirmation", async ({ page }) => {
    await clearMails();
    await page.goto("/contact");
    const form = page.locator("[data-contact-form]");
    await form.locator('[name="name"]').fill("Asha Verma");
    await form.locator('[name="email"]').fill(who.toUpperCase());
    await form.locator('[name="message"]').fill("Thank you for the metro guide.");
    await form.locator("[data-contact-submit]").click();
    await expect(page.locator("[data-contact-success]")).toBeVisible();
    expect(await db("select id from subscribers where email = $1", [who])).toHaveLength(1);
    expect((await mails()).filter((m) => m.to[0].email === who)).toHaveLength(0);
    // footer box: already on the list
    await page.locator('footer [data-newsletter-mini="footer"] input[type=email]').fill(who);
    await page.locator('footer [data-newsletter-mini="footer"] button[type=submit]').click();
    await expect(page.locator("footer [data-newsletter-status]")).toHaveText("You're already on the list!");
    expect(await db("select id from subscribers where email = $1", [who])).toHaveLength(1);
  });

  test("honeypot: bots get a fake success and nothing is stored", async ({ request }) => {
    const r = await request.post("/api/contact", { data: { name: "Bot", email: "bot@example.com", kind: "query", message: "buy cheap stuff", website: "http://spam" } });
    expect((await r.json()).status).toBe("sent");
    expect(await db("select id from contact_messages where email = 'bot@example.com'")).toHaveLength(0);
  });

  test("footer newsletter box adds a new subscriber (confirmation email)", async ({ page }) => {
    await clearMails();
    const e = `footer${Date.now()}@example.com`;
    await page.goto("/tourism");
    await page.locator('footer [data-newsletter-mini="footer"] input[type=email]').fill(e);
    await page.locator('footer [data-newsletter-mini="footer"] button[type=submit]').click();
    await expect(page.locator("footer [data-newsletter-status]")).toContainText("Check your inbox");
    expect((await db("select source from subscribers where email = $1", [e]))[0].source).toBe("footer");
    expect((await mails()).some((m) => m.to[0].email === e)).toBe(true);
  });
});

// ───────────────────────── 3. Email marketing ─────────────────────────
test.describe("3. Email marketing", () => {
  test.describe.configure({ mode: "serial" });
  const CRON = { Authorization: "Bearer e2e-cron-secret" };
  const fan = `fan${Date.now()}@example.com`;
  const pending = `pending${Date.now()}@example.com`;
  const slug = `test-blog-email-${Date.now()}`;

  test.beforeAll(async () => {
    await db("insert into subscribers (email, source, consent, confirmed_at) values ($1, 'footer', true, now())", [fan]);
    await db("insert into subscribers (email, source, consent) values ($1, 'footer', true)", [pending]);
    await db("delete from updates");
    await db("delete from newsletter_sends where kind = 'digest'");
  });

  test("no new updates → the 8 AM job sends no digest", async ({ request }) => {
    await clearMails();
    const r = await (await request.get("/api/cron/daily-digest", { headers: CRON })).json();
    expect(r.digest.skipped).toBe("No new updates today");
    expect((await mails()).filter((m) => m.subject.includes("daily"))).toHaveLength(0);
    expect((await request.get("/api/cron/daily-digest")).status()).toBe(401);
  });

  test("publishing a blog emails confirmed subscribers once, with UTM links back", async ({ request }) => {
    await clearMails();
    const [author] = await db<{ id: string }>("select id from authors limit 1");
    await db(
      "insert into posts (slug, title, excerpt, content_html, status, published_at, cover_url, cover_alt, author_id) values ($1, 'Ganga Barrage at Dusk', 'Evening light, chai and the long walk over the river.', '<p>Hello</p>', 'published', now(), '/images/kanpur/ganga-barrage.jpg', 'The barrage at dusk', $2)",
      [slug, author?.id ?? null],
    );
    await request.get("/api/cron/publish-scheduled", { headers: CRON });
    const sent = (await mails()).filter((m) => m.subject.includes("Ganga Barrage at Dusk"));
    expect(sent.map((m) => m.to[0].email)).toContain(fan);
    expect(sent.map((m) => m.to[0].email)).not.toContain(pending); // not confirmed yet
    const html = sent.find((m) => m.to[0].email === fan)!.htmlContent;
    expect(html).toContain("Read the full blog");
    expect(html).toContain(`/blogs/${slug}?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=blog-${slug}`);
    expect(html).toContain("ganga-barrage.jpg");
    expect(html).toContain("Unsubscribe");
    expect(html).toContain("kanpurkikahaani@gmail.com");
    // a second trigger never re-sends
    await clearMails();
    await request.get("/api/cron/daily-digest", { headers: CRON });
    expect((await mails()).filter((m) => m.subject.includes("Ganga Barrage at Dusk"))).toHaveLength(0);
    // the link in the email opens the post
    const link = html.match(/href="([^"]*\/blogs\/[^"]+utm_content=button[^"]*)"/)![1].replace(/&amp;/g, "&");
    expect((await request.get(new URL(link).pathname + new URL(link).search)).status()).toBe(200);
  });

  test("admin: add a Daily Update, test-send, then the 8 AM digest goes out once", async ({ page, request }) => {
    for (const password of ["Correct-Horse-Battery-9", "Brand-New-Pass-2026"]) {
      await page.goto("/admin/login?next=%2Fadmin%2Fnewsletter");
      await page.fill("input[name=email]", "team@kanpurkikahaani.site");
      await page.fill("input[name=password]", password);
      await page.click('button:has-text("Sign in with email")');
      if (await page.waitForURL("**/admin/newsletter", { timeout: 15000 }).then(() => true).catch(() => false)) break;
    }
    await expect(page.locator("[data-email-status]")).toHaveText("Connected");
    const f = page.locator("[data-update-form]");
    await f.locator('[name="title"]').fill("Lucknow Mahotsav opens this weekend");
    await f.locator('[name="summary"]').fill("Ten days of crafts, food and music at Smriti Upvan.");
    await f.locator('[name="category"]').selectOption("event");
    await f.locator('[name="city"]').selectOption("lucknow");
    await f.locator('[name="link"]').fill("/events?city=lucknow");
    await f.locator("[data-update-submit]").click();
    await expect(page.getByText("Update added.")).toBeVisible();

    await clearMails();
    await page.locator("[data-test-digest]").click();
    await expect(page.locator("[data-test-result]")).toContainText("Test digest (1 updates) sent");
    let m = await mails();
    expect(m.map((x) => x.to[0].email)).toEqual(["team@kanpurkikahaani.site"]);
    expect(m[0].subject).toContain("[TEST]");
    await page.locator("[data-test-blog]").click();
    await expect(page.locator("[data-test-result]")).toContainText("Test email for");

    // public page + RSS
    await page.goto("/updates");
    await expect(page.locator("[data-update]")).toContainText("Lucknow Mahotsav opens this weekend");
    const rss = await (await request.get("/updates/rss.xml")).text();
    expect(rss).toContain("<title>Lucknow Mahotsav opens this weekend</title>");

    await clearMails();
    const r = await (await request.get("/api/cron/daily-digest", { headers: CRON })).json();
    expect(r.digest.items).toBe(1);
    m = await mails();
    const digest = m.find((x) => x.to[0].email === fan)!;
    expect(digest.subject).toContain("Lucknow Mahotsav");
    expect(digest.htmlContent).toContain("/events?city=lucknow&amp;utm_source=newsletter&amp;utm_medium=email");
    expect(m.some((x) => x.to[0].email === pending)).toBe(false);
    // once a day only
    await clearMails();
    const again = await (await request.get("/api/cron/daily-digest", { headers: CRON })).json();
    expect(again.digest.skipped).toBeTruthy();
    expect((await mails()).length).toBe(0);
  });

  test("blog RSS at /blog/rss.xml", async ({ request }) => {
    const r = await request.get("/blog/rss.xml");
    expect(r.status()).toBe(200);
    expect(await r.text()).toContain("<rss");
  });
});
