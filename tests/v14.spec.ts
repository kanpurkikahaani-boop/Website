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
      await expect(panel).toContainText("Hi, I'm Kio! What can I help you with?");
      await expect(panel.locator("[data-chat-chips] button")).toHaveCount(5);
      if (width === 375) {
        // Measure after the open animation (it slides up a few px), not mid-way.
        await panel.evaluate((el) => Promise.all(el.getAnimations().map((an) => an.finished)));
        const box = (await panel.boundingBox())!;
        expect(Math.round(box.y)).toBe(108); // below the sticky header: its icons stay visible
        expect(box.width).toBe(375);
      }
      // quick reply chip
      await panel.locator("[data-chat-chips] button", { hasText: "Where to stay" }).click();
      await expect(panel.locator('[data-chat-msg="user"]').last()).toContainText("where to stay");
      // no city yet → the bot asks which one, with city chips
      await expect(panel.locator('[data-chat-msg="bot"]').last()).toContainText("Which city");
      await panel.locator("[data-chat-chips] button", { hasText: "Lucknow" }).click();
      await expect(panel.locator('[data-chat-msg="bot"]').last()).toContainText("stays in Lucknow");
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
      await expect(page.locator("[data-chat-panel]")).toContainText("Hi, I'm Kio! What can I help you with?");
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

    // v18: the public Daily Updates page was removed; its old URL lands on Upcoming Events
    await page.goto("/updates");
    await expect(page).toHaveURL(/\/events$/);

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

// ───────────────────────── 4. Full translation ─────────────────────────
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
const asLang = (lang: string) => ({ cookies: [], origins: [{ origin: "http://localhost:3100", localStorage: [{ name: "kkk-lang", value: lang }, { name: "kkk-lang-prompted", value: "1" }, { name: "kkk-test-no-chat-popup", value: "1" }] }] });
/** Brand and product names that stay in English on purpose. */
const KEEP = /^(Kanpur Ki Kahaani|BookMyShow|District|Booking\.com|MakeMyTrip|Airbnb|Google( Maps| Images)?|Spotify|WhatsApp|Instagram|Facebook|Medium|Reddit|Substack|X|IIT|CSA|CSJMU|HBTU|GSVM|LLR|PDF|PNG|SVG|RSS|UPMRC|UP|NCMC|SBI|GoSmart|EN|KNU|LKO|AGR|IXD|VNS|AYJ|CNB|AC|Wi-Fi|NH-\d+|Open-Meteo|IMD|AQI|UV)$/;

async function englishLeft(page: Page, lang: string) {
  return page.evaluate(([lang, keep]) => {
    const re = new RegExp(keep);
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (el.closest("script,style,noscript,[data-no-translate],[hidden],.sr-only,[aria-hidden=true],[lang=hi],[lang=ur],[lang=bho]")) continue;
      if (!el.offsetParent && getComputedStyle(el).position !== "fixed") continue;
      const t = (n.nodeValue ?? "").trim();
      if (!/[A-Za-z]{3}/.test(t) || t.includes(`[${lang}]`) || re.test(t)) continue;
      // keyed UI strings are real Hindi/Urdu; anything still Latin here is English
      if (/[ऀ-ॿ؀-ۿ]/.test(t) && !/[A-Za-z]{4,}\s+[A-Za-z]{4,}/.test(t)) continue;
      out.push(t.slice(0, 80));
    }
    return [...new Set(out)];
  }, [lang, KEEP.source] as const);
}

test.describe("4. Full translation", () => {
  test.describe.configure({ mode: "serial" });

  test("admin translates all site text and every blog (Google, saved)", async ({ page }) => {
    test.setTimeout(240_000);
    await adminLogin(page, "/admin/translations");
    await expect(page.locator("[data-translate-status]")).toHaveText("Connected");
    await page.locator("[data-translate-all]").click();
    await expect(page.locator("[data-translate-log]")).toContainText("All done", { timeout: 200_000 });
    const [{ n }] = await db<{ n: string }>("select count(*) n from content_translations where lang = 'ur'");
    expect(Number(n)).toBeGreaterThan(1000);
    expect((await db("select post_id from post_translations")).length).toBeGreaterThan(0);
  });

  for (const lang of ["hi", "bho", "ur"]) {
    test(`${lang}: no English left on the main pages; title and meta translated`, async ({ browser }) => {
      test.setTimeout(180_000);
      const ctx = await browser.newContext({ storageState: asLang(lang) });
      const page = await ctx.newPage();
      const report: Record<string, string[]> = {};
      for (const path of ["/", "/tourism", "/culture-history", "/food-nightlife", "/cities/agra", "/events", "/discover-stay/accommodation?city=lucknow", "/discover-stay/metro-lines", "/contact", "/weather", "/this-page-does-not-exist"]) {
        await page.goto(path);
        await page.waitForTimeout(1500);
        const left = await englishLeft(page, lang);
        if (left.length) report[path] = left;
      }
      // Machine translation ("[hi] …" in the test stack) or a hand correction (overrides/<lang>.json,
      // e.g. the v18 site title) — either way, no longer the English title.
      const title = await page.title();
      expect(title.includes(`[${lang}]`) || !/^[\x20-\x7E]+$/.test(title), title).toBe(true);
      await page.goto("/");
      await page.waitForTimeout(1200);
      expect(await page.locator('meta[name="description"]').first().getAttribute("content")).toContain(`[${lang}]`);
      expect(report, JSON.stringify(report, null, 1)).toEqual({});
      await ctx.close();
    });
  }

  test("blogs: translated body (formatting kept), title; hand corrections win", async ({ page, browser }) => {
    const [post] = await db<{ id: string; slug: string; title: string }>("select p.id, p.slug, p.title from posts p join post_translations t on t.post_id = p.id where p.status = 'published' and p.published_at <= now() and t.lang = 'hi' and not t.edited and length(t.html) > 300 order by (t.html like '%<figure%') desc, p.published_at limit 1");
    const ctx = await browser.newContext({ storageState: asLang("hi") });
    const v = await ctx.newPage();
    await v.goto(`/blogs/${post.slug}`);
    await expect(v.locator("h1")).toContainText("[hi]");
    await expect(v.locator("#introduction")).toContainText("[hi]");
    // image alt text is translated too (Google leaves attributes alone, so it's done separately)
    for (const alt of await v.locator("[data-blog-body] img").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("alt") ?? ""))) if (alt) expect(alt).toContain("[hi]");
    // formatting intact: same tags as the English
    const tagsHi = await v.locator("[data-blog-body]").evaluateAll((els) => els.map((e) => [...e.querySelectorAll("*")].map((x) => x.tagName).join(",")).join("|"));
    await v.locator("[data-lang-switcher]").click();
    await v.locator('[data-lang-option="en"]').first().click();
    await expect(v.locator("h1")).not.toContainText("[hi]");
    const tagsEn = await v.locator("[data-blog-body]").evaluateAll((els) => els.map((e) => [...e.querySelectorAll("*")].map((x) => x.tagName).join(",")).join("|"));
    expect(tagsHi).toBe(tagsEn);
    const figsEn = await v.locator("[data-blog-body] figure").evaluateAll((f) => f.map((x) => `${x.className}|${(x as HTMLElement).style.width}`));

    // correct the Hindi title in the blog editor
    await adminLogin(page, `/admin/blogs/${post.id}/edit`);
    await page.locator("details summary", { hasText: "Translations" }).click();
    const panel = page.locator("[data-translations-panel]");
    await expect(panel.locator('[data-tr-status="hi"]')).toHaveText("Machine-translated");
    await panel.locator('[data-tr-edit="hi"]').click();
    await panel.locator('[data-tr-form="hi"] [data-tr-title]').fill("हाथ से सुधारा गया शीर्षक");
    await panel.locator('[data-tr-form="hi"] [data-tr-save]').click();
    await expect(panel.locator("[data-tr-msg]")).toContainText("saved");
    await expect(panel.locator('[data-tr-status="hi"]')).toHaveText("Corrected by hand");
    await v.locator("[data-lang-switcher]").click();
    await v.locator('[data-lang-option="hi"]').first().click();
    await v.goto(`/blogs/${post.slug}`);
    await expect(v.locator("h1")).toContainText("हाथ से सुधारा गया शीर्षक");
    // a hand-saved version keeps the page extras: same tags (hidden "opens in new tab" notes) and heading anchors
    await expect(v.locator("#introduction")).toContainText("[hi]");
    const tagsFixed = await v.locator("[data-blog-body]").evaluateAll((els) => els.map((e) => [...e.querySelectorAll("*")].map((x) => x.tagName).join(",")).join("|"));
    expect(tagsFixed).toBe(tagsEn);
    const figs = (p: Page) => p.locator("[data-blog-body] figure").evaluateAll((f) => f.map((x) => `${x.className}|${(x as HTMLElement).style.width}`));
    expect(await figs(v)).toEqual(figsEn);
    expect(await v.locator("[data-blog-body] h2:not([id])").count()).toBe(0);
    await ctx.close();
  });

  test("Urdu: right-to-left, Nastaliq, header + chatbot + cards mirrored", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: asLang("ur"), viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    await page.goto("/discover-stay/accommodation?city=agra");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ur");
    expect((await page.locator("h1").evaluate((e) => getComputedStyle(e).fontFamily)).toLowerCase()).toContain("nastaliq");
    const btn = (await page.locator("[data-chat-button]").boundingBox())!;
    expect(btn.x).toBeLessThan(200); // bottom-LEFT in RTL
    await page.locator("[data-chat-button]").click();
    const panel = (await page.locator("[data-chat-panel]").boundingBox())!;
    expect(panel.x).toBeLessThan(100);
    const card = page.locator("[data-stay]").first();
    const gallery = (await card.locator("[data-gallery]").boundingBox())!;
    const cardBox = (await card.boundingBox())!;
    expect(gallery.x + gallery.width).toBeGreaterThan(cardBox.x + cardBox.width - 5); // photo on the right
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
    await ctx.close();
  });

  test("?lang= in links: opens in that language and is remembered; chatbot replies in it with ?lang links", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: "tests/support/storage.json" });
    const page = await ctx.newPage();
    await page.goto("/events?lang=bho");
    await expect(page.locator("html")).toHaveAttribute("lang", "bho");
    await page.goto("/tourism");
    await expect(page.locator("html")).toHaveAttribute("lang", "bho");
    await expect(page).toHaveURL(/lang=bho/); // shareable
    await page.locator("[data-chat-button]").click();
    await expect(page.locator('[data-chat-msg="bot"]').first()).toContainText("प्रणाम"); // written in Bhojpuri
    await ask(page, "hotels in agra");
    const link = page.locator('[data-chat-link="/discover-stay/accommodation?city=agra"]').last();
    await expect(link).toContainText("आगरा में ठहरे के जगह");
    expect(await link.getAttribute("href")).toBe("/discover-stay/accommodation?city=agra&lang=bho");
    await ctx.close();
  });
});

// ───────────── 5. Audiobook ─────────────
/** A stand-in for the browser voice: records what is spoken, "speaks" each paragraph in 300 ms. */
const FAKE_SPEECH = () => {
  const w = window as unknown as Record<string, unknown>;
  const log: { text: string; lang: string; rate: number; voice: string | null }[] = [];
  w.__spoken = log;
  const voices = [
    { name: "English India", lang: "en-IN", default: true, localService: true, voiceURI: "en" },
    { name: "Hindi India", lang: "hi-IN", default: false, localService: true, voiceURI: "hi" },
  ];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: SpeechSynthesisUtterance[] = [];
  const runNext = () => {
    const u = queue[0];
    if (!u) return;
    log.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice?.name ?? null });
    u.onstart?.(new Event("start") as SpeechSynthesisEvent);
    timer = setTimeout(() => {
      queue.shift();
      u.onend?.(new Event("end") as SpeechSynthesisEvent);
      runNext();
    }, 300);
  };
  const synth = {
    getVoices: () => voices,
    speak: (u: SpeechSynthesisUtterance) => {
      queue.push(u);
      if (queue.length === 1) runNext();
    },
    cancel: () => {
      clearTimeout(timer);
      queue = [];
      w.__cancelled = ((w.__cancelled as number) ?? 0) + 1;
    },
    pause() {},
    resume() {},
    addEventListener() {},
    removeEventListener() {},
    speaking: false,
    paused: false,
    pending: false,
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  class Utt {
    text: string;
    lang = "";
    rate = 1;
    voice: { name: string } | null = null;
    onstart?: (e: Event) => void;
    onend?: (e: Event) => void;
    onerror?: (e: Event) => void;
    constructor(t: string) {
      this.text = t;
    }
  }
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utt, configurable: true });
};
type Spoken = { text: string; lang: string; rate: number; voice: string | null }[];

test.describe("5. Audiobook", () => {
  test.describe.configure({ mode: "serial" });
  let slug = "";
  test.beforeAll(async () => {
    const [p] = await db<{ slug: string }>("select p.slug from posts p where p.title like 'Why Navaratri%' and p.status = 'published' and p.published_at <= now() and exists (select 1 from post_translations t where t.post_id = p.id and length(t.html) > 500) order by p.published_at desc limit 1");
    slug = p.slug;
  });

  test("listen button by the title; plays, highlights, follows, pauses, skips, speeds up, stops on leaving", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: "tests/support/storage.json" });
    await ctx.addInitScript(FAKE_SPEECH);
    const { page, errors } = await freshPage(ctx);
    await page.goto(`/blogs/${slug}`);
    const listen = page.locator("[data-listen]");
    await expect(listen).toContainText("Listen to this blog");
    await expect(listen).toContainText(/\d+ min listen/);
    // right under the title
    const h1 = (await page.locator("[data-blog-title]").boundingBox())!;
    const btn = (await listen.boundingBox())!;
    expect(btn.y - (h1.y + h1.height)).toBeLessThan(60);
    await listen.click();
    const player = page.locator("[data-audio-player]");
    await expect(player).toBeVisible();
    await expect(page.locator("[data-audio-toggle]")).toHaveAttribute("data-state", "playing");
    // first the title, then paragraphs, highlighted one at a time
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __spoken: Spoken }).__spoken ?? []).length)).toBeGreaterThan(1);
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: Spoken }).__spoken);
    expect(spoken[0].text).toBe((await page.locator("[data-blog-title]").innerText()).trim());
    expect(spoken[0].lang).toBe("en-IN");
    await expect(page.locator(".kkk-reading")).toHaveCount(1);
    // chat button lifted above the bar
    const bar = (await player.boundingBox())!;
    const chat = (await page.locator("[data-chat-button]").boundingBox())!;
    expect(chat.y + chat.height).toBeLessThanOrEqual(bar.y + 1);
    // pause → nothing more spoken
    await page.locator("[data-audio-toggle]").click();
    await expect(page.locator("[data-audio-toggle]")).toHaveAttribute("data-state", "paused");
    const n = await page.evaluate(() => (window as unknown as { __spoken: Spoken }).__spoken.length);
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => (window as unknown as { __spoken: Spoken }).__spoken.length)).toBe(n);
    // speed 1.5 and resume
    await page.locator("[data-audio-speed]").selectOption("1.5");
    await page.locator("[data-audio-toggle]").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: Spoken }).__spoken.at(-1)!.rate)).toBe(1.5);
    // next paragraph
    const before = await page.evaluate(() => (window as unknown as { __spoken: Spoken }).__spoken.at(-1)!.text);
    await page.locator("[data-audio-fwd]").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: Spoken }).__spoken.at(-1)!.text)).not.toBe(before);
    // progress moves
    await expect.poll(async () => Number(await page.locator("[data-audio-progress]").inputValue())).toBeGreaterThan(0);
    // follow-along toggle is remembered
    await page.locator("[data-audio-follow]").uncheck();
    expect(await page.evaluate(() => localStorage.getItem("kkk-audio-follow"))).toBe("0");
    // leaving the page stops the voice
    const cancelled = await page.evaluate(() => (window as unknown as { __cancelled: number }).__cancelled);
    await page.locator("header a[href='/']").first().click();
    await page.waitForURL((u) => u.pathname === "/");
    expect(await page.evaluate(() => (window as unknown as { __cancelled: number }).__cancelled)).toBeGreaterThan(cancelled);
    await expect(page.locator("[data-audio-player]")).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const [lang, voiceLang, notice] of [
    ["hi", "hi-IN", null],
    ["bho", "hi-IN", "Hindi"],
    ["ur", "ur-IN", "Urdu"],
  ] as const) {
    test(`reads in ${lang} (${voiceLang})`, async ({ browser }) => {
      const ctx = await browser.newContext({ storageState: asLang(lang) });
      await ctx.addInitScript(FAKE_SPEECH);
      const page = await ctx.newPage();
      await page.goto(`/blogs/${slug}`);
      await expect(page.locator("[data-blog-title]")).not.toHaveText(/^Why Navaratri/); // translated title in place
      const title = (await page.locator("[data-blog-title]").innerText()).trim();
      await page.locator("[data-listen]").click();
      await expect.poll(() => page.evaluate(() => ((window as unknown as { __spoken?: Spoken }).__spoken ?? []).length)).toBeGreaterThan(0);
      const first = await page.evaluate(() => (window as unknown as { __spoken: Spoken }).__spoken[0]);
      expect(first.lang).toBe(voiceLang);
      expect(first.text).toBe(title); // the translated title is what is read
      if (notice) await expect(page.locator("[data-audio-notice]")).toBeVisible();
      else await expect(page.locator("[data-audio-notice]")).toHaveCount(0);
      await ctx.close();
    });
  }

  test("an MP3 added in the editor plays instead of the browser voice; ±15 s skip; mobile layout", async ({ page, browser }) => {
    const [post] = await db<{ id: string }>("select id from posts where slug = $1", [slug]);
    const setAudio = async (url: string) => {
      await page.goto(`/admin/blogs/${post.id}/edit`);
      await page.locator("details summary", { hasText: "Audio" }).click();
      await page.locator("#post-audio").fill(url);
      await page.getByRole("button", { name: "Update", exact: true }).click();
      await expect.poll(async () => (await db<{ audio_url: string | null }>("select audio_url from posts where id = $1", [post.id]))[0].audio_url).toBe(url || null);
    };
    await adminLogin(page, `/admin/blogs/${post.id}/edit`);
    // only https audio links are accepted
    await page.locator("details summary", { hasText: "Audio" }).click();
    await page.locator("#post-audio").fill("http://example.test/a.wav");
    await page.getByRole("button", { name: "Update", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Audio must be an https link" }).first()).toBeVisible();
    await setAudio("https://cdn.example.test/story.mp3");
    try {
      const ctx = await browser.newContext({ storageState: "tests/support/storage.json", viewport: { width: 375, height: 760 }, hasTouch: true });
      await ctx.addInitScript(FAKE_SPEECH);
      await ctx.addInitScript(() => {
        const w = window as unknown as Record<string, unknown>;
        HTMLMediaElement.prototype.play = function () {
          w.__mp3 = this.getAttribute("src");
          this.dispatchEvent(new Event("play"));
          return Promise.resolve();
        };
      });
      await ctx.route("https://cdn.example.test/**", (r) => r.fulfill({ status: 404 }));
      const v = await ctx.newPage();
      await v.goto(`/blogs/${slug}`);
      await v.locator("[data-listen]").click();
      await expect.poll(() => v.evaluate(() => (window as unknown as { __mp3?: string }).__mp3)).toBe("https://cdn.example.test/story.mp3");
      expect(await v.evaluate(() => ((window as unknown as { __spoken?: Spoken }).__spoken ?? []).length)).toBe(0);
      await expect(v.locator("[data-audio-back]")).toHaveAttribute("aria-label", "Back 15 seconds");
      const bar = (await v.locator("[data-audio-player]").boundingBox())!;
      expect(bar.width).toBeLessThanOrEqual(375);
      expect(bar.y + bar.height).toBeLessThanOrEqual(761);
      expect(await v.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      await v.screenshot({ path: "reports/screenshots/v14-audio-mobile.png" });
      await ctx.close();
    } finally {
      await setAudio("");
    }
  });
});
