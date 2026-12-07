/**
 * v13: sticky top bar + navbar, Substack link, floating editor toolbar, Booking.com-style stay search.
 */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const ADMIN = { email: "team@kanpurkikahaani.site", password: "Correct-Horse-Battery-9" };
const SUBSTACK = "https://open.substack.com/pub/kanpurkikahaani";
const data = JSON.parse(readFileSync("src/data/stays.json", "utf8")) as {
  stays: { id: string; city: string; type: string; pricePerNight: number; unavailableDates: { from: string; to: string }[] }[];
  currentOffers: { id: string; validTill: string }[];
};

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_|favicon/.test(m.text()) && errors.push(m.text()));
  return errors;
}

test.describe("1–2. Sticky social bar + Substack", () => {
  for (const width of [1280, 375]) {
    test(`top bar and navbar stay visible on every page (${width}px)`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, storageState: "tests/support/storage.json" });
      const page = await ctx.newPage();
      for (const path of ["/", "/tourism", "/events", "/discover-stay/metro-lines", "/discover-stay/accommodation", "/blogs", "/cities/agra"]) {
        await page.goto(path);
        await page.evaluate(() => window.scrollTo(0, 1600));
        await page.waitForTimeout(250);
        const bar = (await page.locator("[data-topbar]").boundingBox())!;
        const header = (await page.locator("header").first().boundingBox())!;
        expect(bar.y, path).toBe(0);
        expect(Math.round(header.y), path).toBe(36);
        const bg = await page.locator("[data-topbar]").evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(bg).not.toBe("rgba(0, 0, 0, 0)");
        const z = Number(await page.locator("[data-topbar]").evaluate((el) => getComputedStyle(el).zIndex));
        expect(z).toBeGreaterThanOrEqual(50);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
      }
      // no city names in the bar, only icons
      await expect(page.locator("[data-topbar]")).not.toContainText("Lucknow");
      expect((await page.locator("[data-topbar]").innerText()).trim()).toBe("");
      await ctx.close();
    });
  }

  test("anchor links land below the sticky header", async ({ page }) => {
    for (const url of ["/tourism#moti-jheel", "/discover-stay/metro-lines#station-bada-chauraha", "/#reach"]) {
      await page.goto(url);
      await page.waitForTimeout(800);
      const id = url.split("#")[1];
      const top = await page.locator(`[id="${id}"]`).evaluate((el) => el.getBoundingClientRect().top);
      expect(top, url).toBeGreaterThanOrEqual(108);
    }
  });

  test("Substack in the top bar and footer, new tab, labelled", async ({ page }) => {
    await page.goto("/");
    for (const scope of ["[data-topbar]", "footer"]) {
      const a = page.locator(`${scope} a[href="${SUBSTACK}"]`);
      await expect(a).toHaveCount(1);
      await expect(a).toHaveAttribute("target", "_blank");
      await expect(a).toHaveAttribute("rel", "noopener noreferrer");
      await expect(a).toHaveAttribute("aria-label", "Substack");
      await expect(a.locator("svg")).toBeVisible();
    }
    // same size as the other icons
    const sizes = await page.locator("[data-topbar] a svg").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    expect(new Set(sizes).size).toBe(1);
  });
});

test.describe("3. Floating toolbar in the blog editor", () => {
  test.describe.configure({ mode: "serial" });
  async function signIn(page: Page) {
    for (const password of [ADMIN.password, "Brand-New-Pass-2026"]) {
      await page.goto("/admin/login?next=%2Fadmin%2Fblogs%2Fnew");
      await page.fill("input[name=email]", ADMIN.email);
      await page.fill("input[name=password]", password);
      await page.click('button:has-text("Sign in with email")');
      const ok = await page.waitForURL("**/admin/blogs/new", { timeout: 15_000 }).then(() => true).catch(() => false);
      if (ok) return;
    }
    throw new Error("admin sign-in failed");
  }

  /** Select a word inside the Nth paragraph: double-click it like a person would (or set the range for touch). */
  async function selectWord(page: Page, n: number, word: string, touch = false) {
    const p = page.locator(".ProseMirror p").nth(n);
    await p.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600); // so a second double-click on the same word isn't read as a triple-click
    if (touch) {
      await page.locator(".ProseMirror").focus();
      await p.evaluate((el, w) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let text = walker.nextNode() as Text;
        while (text && !text.data.includes(w)) text = walker.nextNode() as Text;
        const i = text.data.indexOf(w);
        const r = document.createRange();
        r.setStart(text, i);
        r.setEnd(text, i + w.length);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(r);
      }, word);
    } else {
      const box = await p.evaluate((el, w) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let text = walker.nextNode() as Text;
        while (text && !text.data.includes(w)) text = walker.nextNode() as Text;
        const i = text.data.indexOf(w);
        const r = document.createRange();
        r.setStart(text, i);
        r.setEnd(text, i + w.length);
        return r.getBoundingClientRect().toJSON();
      }, word);
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    }
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => window.getSelection()!.toString().trim())).toBe(word);
  }

  test("bold, italic, underline and link a word halfway down a long post", async ({ page }) => {
    const errors = watchErrors(page);
    await signIn(page);
    const editor = page.locator(".ProseMirror");
    await editor.click();
    for (let i = 0; i < 40; i++) {
      await page.keyboard.type(`Paragraph ${i} about the ghats of Bithoor and the lanes of Kanpur.`);
      await page.keyboard.press("Enter");
    }
    // main toolbar stays visible (sticky) while the post is scrolled
    await page.locator(".ProseMirror p").nth(20).scrollIntoViewIfNeeded();
    const tb = (await page.locator("[data-editor-toolbar]").boundingBox())!;
    expect(tb.y).toBeGreaterThanOrEqual(100);
    expect(tb.y).toBeLessThan(140);

    await selectWord(page, 20, "ghats");
    const bubble = page.locator("[data-bubble-toolbar]");
    await expect(bubble).toBeVisible();
    // positioned near the selection (above it, or below when there's no room)
    const sel = await page.evaluate(() => window.getSelection()!.getRangeAt(0).getBoundingClientRect().toJSON());
    const bb = (await bubble.boundingBox())!;
    expect(Math.abs(bb.y + bb.height - sel.top) < 30 || Math.abs(bb.y - sel.bottom) < 30).toBe(true);

    await bubble.locator('[data-bubble="bold"]').click();
    await bubble.locator('[data-bubble="italic"]').click();
    await bubble.locator('[data-bubble="underline"]').click();
    const p20 = page.locator(".ProseMirror p").nth(20);
    await expect(p20.locator("strong em u, strong u em, em strong u, u strong em").first()).toHaveText("ghats");
    // selection kept after clicking (not collapsed)
    expect(await page.evaluate(() => window.getSelection()!.toString())).toBe("ghats");

    await bubble.locator('[data-bubble="link"]').click();
    const input = page.locator("[data-bubble-input]");
    await expect(input).toBeFocused();
    await input.fill("example.com/bithoor");
    await input.press("Enter");
    await expect(p20.locator('a[href="https://example.com/bithoor"]')).toHaveText("ghats");

    // remove link from the bubble
    await selectWord(page, 20, "ghats");
    await bubble.locator('[data-bubble="remove-link"]').click();
    await expect(p20.locator("a")).toHaveCount(0);

    // Escape hides it; clearing the selection hides it
    await selectWord(page, 22, "lanes");
    await expect(bubble).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bubble).toBeHidden();
    await selectWord(page, 22, "lanes");
    await expect(bubble).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(bubble).toBeHidden();

    // shortcuts: Ctrl+B and Ctrl+K
    await selectWord(page, 24, "Kanpur");
    await page.keyboard.press("Control+b");
    await expect(page.locator(".ProseMirror p").nth(24).locator("strong")).toHaveText("Kanpur");
    await page.keyboard.press("Control+k");
    await expect(page.locator("[data-bubble-input]")).toBeFocused();
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
  });

  test("works with a touch screen", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, storageState: "tests/support/storage.json" });
    const page = await ctx.newPage();
    await signIn(page);
    await page.locator(".ProseMirror").tap();
    await page.keyboard.type("A short line about Moti Jheel at dawn.");
    await selectWord(page, 0, "Jheel", true);
    const bubble = page.locator("[data-bubble-toolbar]");
    await expect(bubble).toBeVisible();
    await bubble.locator('[data-bubble="bold"]').tap();
    await expect(page.locator(".ProseMirror strong")).toHaveText("Jheel");
    const bb = (await bubble.boundingBox())!;
    expect(bb.x).toBeGreaterThanOrEqual(0);
    expect(bb.x + bb.width).toBeLessThanOrEqual(390);
    await ctx.close();
  });
});

test.describe("4. Accommodation search", () => {
  const ACC = "/discover-stay/accommodation";
  // The sample stays' booked dates are in December 2026: run these tests "on" 3 Dec 2026.
  const TODAY = "2026-12-03";
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00+05:30`));
  });

  test("Kanpur, 5–10 Dec 2026, budget + type: results, nights, totals and booking links", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`${ACC}?city=kanpur`);
    // dates through the calendar
    await page.locator("[data-dates-button]").click();
    const first = page.locator('[data-day="2026-12-05"]').first();
    await expect(first).toBeEnabled();
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true"); // check-in registered before picking check-out
    await page.locator('[data-day="2026-12-10"]').first().click();
    await expect(page.locator("[data-nights]")).toHaveText("5 nights");
    await expect(page).toHaveURL(/checkin=2026-12-05&checkout=2026-12-10/);
    // budget quick option + a stay type
    await page.locator('[data-budget-quick="2-5"]').click();
    await page.locator('[data-type-chips] [data-type="Hotel Room"]').click();
    await page.locator("[data-search-button]").click();
    await expect(page).toHaveURL(/min=2000&max=5000/);
    await expect(page).toHaveURL(/types=Hotel(\+|%20)Room/);

    const expected = data.stays.filter(
      (s) => s.city === "kanpur" && s.type === "Hotel Room" && s.pricePerNight >= 2000 && s.pricePerNight <= 5000 && s.unavailableDates.every((r) => r.to < "2026-12-05" || r.from > "2026-12-09"),
    );
    const cards = page.locator("[data-stay]");
    await expect(cards).toHaveCount(expected.length);
    await expect(page.locator("[data-stays-count]")).toContainText(`${expected.length} stay`);
    await expect(page.locator("[data-stays-count]")).toContainText("Kanpur");
    for (const c of await cards.all()) {
      await expect(c).toHaveAttribute("data-type", "Hotel Room");
      const price = Number(await c.getAttribute("data-price"));
      expect(price).toBeGreaterThanOrEqual(2000);
      expect(price).toBeLessThanOrEqual(5000);
      await expect(c.locator("[data-total]")).toContainText(`₹${(price * 5).toLocaleString("en-IN")}`);
      await expect(c.locator("[data-metro]")).not.toBeEmpty();
      await expect(c.locator("[data-airport]")).toContainText("Chakeri (KNU)");
      await expect(c.locator("[data-railway]")).toContainText("Kanpur Central");
      await expect(c.locator("[data-google-links] a").first()).toHaveAttribute("href", /google\.com\/maps/);
      const booking = new URL((await c.locator('[data-book="booking"]').getAttribute("href"))!);
      expect(booking.host).toBe("www.booking.com");
      expect(booking.searchParams.get("checkin")).toBe("2026-12-05");
      expect(booking.searchParams.get("checkout")).toBe("2026-12-10");
      expect(booking.searchParams.get("group_adults")).toBe("2");
      expect(booking.searchParams.get("no_rooms")).toBe("1");
      expect(booking.searchParams.get("ss")).toContain("Kanpur");
      const airbnb = new URL((await c.locator('[data-book="airbnb"]').getAttribute("href"))!);
      expect(airbnb.host).toBe("www.airbnb.co.in");
      expect(airbnb.pathname).toMatch(/^\/s\/.+Kanpur\/homes$/);
      expect(airbnb.searchParams.get("checkin")).toBe("2026-12-05");
      expect(airbnb.searchParams.get("adults")).toBe("2");
      await expect(c.locator('[data-book="makemytrip"]')).toHaveAttribute("href", "https://www.makemytrip.com/hotels/kanpur-hotels.html");
      for (const a of await c.locator("[data-book]").all()) {
        await expect(a).toHaveAttribute("target", "_blank");
        await expect(a).toHaveAttribute("rel", /noopener/);
      }
    }
    // The Mall Road Grand is booked 6–8 Dec, so it never shows for these dates
    await page.goto(`${ACC}?city=kanpur&checkin=2026-12-05&checkout=2026-12-10`);
    await expect(page.locator("[data-nights]")).toHaveText("5 nights");
    await expect(page.locator('[data-stay="kanpur-mall-road-grand"]')).toHaveCount(0);
    await page.goto(`${ACC}?city=kanpur&checkin=2026-12-09&checkout=2026-12-11`);
    await expect(page.locator("[data-nights]")).toHaveText("2 nights");
    await expect(page.locator('[data-stay="kanpur-mall-road-grand"]')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("calendar blocks past dates and check-out before check-in", async ({ page }) => {
    await page.goto(`${ACC}?city=agra`);
    await page.locator("[data-dates-button]").click();
    const d = new Date(`${TODAY}T12:00:00Z`);
    if (d.getUTCDate() > 1) {
      d.setUTCDate(d.getUTCDate() - 1);
      await expect(page.locator(`[data-day="${d.toISOString().slice(0, 10)}"]`).first()).toBeDisabled();
    }
    await page.locator("[data-next-month]").click();
    await page.locator("[data-calendar] [data-month] button:not([disabled])").nth(10).click();
    await page.locator("[data-calendar] [data-month] button:not([disabled])").nth(4).click(); // earlier → becomes the new check-in
    await expect(page).not.toHaveURL(/checkout=/);
  });

  test("filters, sort, empty state and city without a metro", async ({ page }) => {
    await page.goto(`${ACC}?city=varanasi`);
    await expect(page.locator("[data-city-select]")).toHaveValue("varanasi");
    await expect(page.locator("[data-stays-count]")).toContainText("Varanasi");
    for (const c of await page.locator("[data-stay] [data-metro]").all()) await expect(c).toHaveText(/No metro in city/);
    await page.locator('[data-filter="freeCancellation"]').first().click();
    await expect(page.locator('[data-filter="freeCancellation"]').first()).toBeChecked();
    await page.locator("[data-sort]").selectOption("price-asc");
    await expect(page).toHaveURL(/sort=price-asc/);
    await expect
      .poll(async () => {
        const prices = await page.locator("[data-stay]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-price"))));
        return prices.join(",") === [...prices].sort((a, b) => a - b).join(",");
      })
      .toBe(true);
    await expect(page).toHaveURL(/cancel=1/);
    await expect(page).toHaveURL(/sort=price-asc/);
    await page.goto(`${ACC}?city=ayodhya&min=19000`);
    await expect(page.locator("[data-stays-empty]")).toContainText("No stays match");
    await expect(page.locator("[data-stays-empty]")).toContainText("Try widening your budget or dates");
    // reload keeps the search
    await page.goto(`${ACC}?city=Agra&checkin=2099-12-05&checkout=2099-12-10&adults=3`);
    await expect(page.locator("[data-city-select]")).toHaveValue("agra");
    await expect(page.locator("[data-guests-button]")).toContainText("3 adults");
    await expect(page.locator("[data-nights]")).toHaveText("5 nights");
  });

  test("offers strip shows only live offers, with the note", async ({ page }) => {
    await page.goto(ACC);
    const today = new Date().toISOString().slice(0, 10);
    await expect(page.locator("[data-offer]")).toHaveCount(data.currentOffers.filter((o) => o.validTill >= today).length);
    await expect(page.locator("[data-offers-strip]")).toContainText("Offers are indicative. Please check the final price and terms on the booking site.");
    for (const a of await page.locator("[data-offer] a").all()) await expect(a).toHaveAttribute("target", "_blank");
  });

  test("phone: filters open as a bottom sheet, cards stack, no sideways scroll", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, storageState: "tests/support/storage.json" });
    await ctx.clock.setFixedTime(new Date(`${TODAY}T10:00:00+05:30`));
    const page = await ctx.newPage();
    await page.goto(`${ACC}?city=lucknow&checkin=2026-12-20&checkout=2026-12-22`);
    await expect(page.locator("[data-stays-count]")).toContainText("Lucknow");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await page.evaluate(() => window.scrollTo(0, 1400));
    const summary = (await page.locator("[data-mobile-summary]").boundingBox())!;
    expect(Math.round(summary.y)).toBe(108);
    await page.locator("[data-mobile-summary] button").last().click();
    const sheet = page.locator("[data-filter-drawer] [role=dialog]");
    await expect(sheet).toBeVisible();
    const box = (await sheet.boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(800);
    await sheet.locator('[data-filter="breakfast"]').click();
    await expect(sheet.locator('[data-filter="breakfast"]')).toBeChecked();
    await sheet.locator("[data-drawer-apply]").click();
    await expect(page).toHaveURL(/breakfast=1/);
    await ctx.close();
  });
});
