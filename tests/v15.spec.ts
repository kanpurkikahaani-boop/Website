/**
 * v15: chatbot trained on visitor questions (intents, languages, filters, follow-ups).
 * Matching itself is covered by tests/chatbot.test.ts (npm run test:chatbot).
 */
import { expect, test, type Page } from "@playwright/test";

const asLang = (lang: string) => ({
  cookies: [],
  origins: [{ origin: "http://localhost:3100", localStorage: [{ name: "kkk-lang", value: lang }, { name: "kkk-lang-prompted", value: "1" }, { name: "kkk-test-no-chat-popup", value: "1" }] }],
});
const ask = async (page: Page, q: string) => {
  await page.locator("[data-chat-input]").fill(q);
  await page.locator("[data-chat-input]").press("Enter");
  await expect(page.locator("[data-chat-typing]")).toHaveCount(0, { timeout: 5000 });
};
const lastBot = (page: Page) => page.locator('[data-chat-msg="bot"]').last();

test.describe("Chatbot v2", () => {
  test("answers exactly what was asked, with a link to the right section and related chips", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.locator("[data-chat-button]").click();
    await ask(page, "Is Taj Mahal open on Friday?");
    await expect(lastBot(page)).toContainText("closed on Fridays");
    const link = lastBot(page).locator('[data-chat-link="/cities/agra#taj-mahal"]');
    await expect(link).toContainText("Taj Mahal");
    expect(await page.locator("[data-chat-chips] button").count()).toBeGreaterThanOrEqual(2); // 2–3 related chips
    // a timings question gets an honest "don't know" for facts the site lacks, never a made-up time
    await ask(page, "Ram Mandir darshan timings");
    await expect(lastBot(page)).toContainText("don't have");
    await page.locator('[data-chat-link="/cities/agra#taj-mahal"]').first().click();
    await expect(page).toHaveURL(/\/cities\/agra#taj-mahal$/);
    await expect(page.locator("#taj-mahal")).toBeInViewport();
    expect(errors).toEqual([]);
  });

  test("filters: budget and stay type open Accommodation already filtered", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-chat-button]").click();
    await ask(page, "budget stay in varanasi under 2000");
    const link = lastBot(page).locator('[data-chat-link="/discover-stay/accommodation?city=varanasi&max=2000"]');
    await expect(link).toContainText("under ₹2000");
    await link.click();
    await expect(page).toHaveURL(/city=varanasi&max=2000/);
    await expect(page.locator("[data-city-select]")).toHaveValue("varanasi");
    await expect(page.getByText("₹2,000").first()).toBeVisible();
  });

  test("missing city: asks which one, then answers for the city tapped", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-chat-button]").click();
    await ask(page, "best hotels?");
    await expect(lastBot(page)).toContainText("Which city");
    await expect(page.locator("[data-chat-chips] button")).toHaveCount(6);
    await page.getByRole("button", { name: "Agra", exact: true }).click();
    await expect(lastBot(page).locator('[data-chat-link="/discover-stay/accommodation?city=agra"]')).toContainText("View stays in Agra");
  });

  test("off-topic: polite fallback, never a wrong answer", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-chat-button]").click();
    for (const q of ["cricket score", "hotels in delhi"]) {
      await ask(page, q);
      await expect(lastBot(page)).toContainText("outside what I know");
      await expect(lastBot(page).locator('[data-chat-link="/contact"]')).toBeVisible();
    }
  });

  test("Hindi visitor: replies in Hindi, links keep ?lang=hi", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: asLang("hi") });
    const page = await ctx.newPage();
    await page.goto("/");
    await page.locator("[data-chat-button]").click();
    await expect(lastBot(page)).toContainText("नमस्ते");
    await ask(page, "taj mahal ticket price");
    await expect(lastBot(page)).toContainText("ताज महल");
    const link = lastBot(page).locator('[data-chat-link="/cities/agra#taj-mahal"]');
    expect(await link.getAttribute("href")).toBe("/cities/agra?lang=hi#taj-mahal");
    await ctx.close();
  });

  test("Urdu visitor: replies in Urdu (RTL page); 'switch to Hindi' button changes the site language", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: asLang("ur") });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.locator("[data-chat-button]").click();
    await ask(page, "لکھنؤ میں کھانا");
    await expect(lastBot(page)).toContainText("لکھنؤ");
    await ask(page, "Hindi mein website dekh sakte hain?");
    await lastBot(page).locator('[data-chat-link="?lang=hi"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    // the conversation re-renders in the new language
    await expect(page.locator('[data-chat-msg="bot"]').nth(1)).toContainText("लखनऊ");
    await ctx.close();
  });
});
