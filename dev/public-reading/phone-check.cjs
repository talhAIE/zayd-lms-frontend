const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const context = await browser.newContext();
    await context.addInitScript(() =>
      sessionStorage.setItem(
        "zayd-public-reading-session",
        JSON.stringify({
          id: "00000000-0000-4000-8000-000000000001",
          token: "a".repeat(64),
        }),
      ),
    );
    const page = await context.newPage();
    let submitted = null;
    const v = {
      id: "00000000-0000-4000-8000-000000000001",
      revision: 16,
      phase: "details",
      title: "Friends",
      grade: 1,
      index: 0,
      sentenceCount: 6,
      questionCount: 4,
      listened: false,
      sentence: null,
      question: null,
      reportId: null,
      notice: null,
    };
    await page.route("**/api/v1/public-reading/**", async (route) => {
      if (route.request().method() === "POST")
        submitted = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(v),
      });
    });
    await page.goto("http://127.0.0.1:5197/reading-demo");
    await page.getByLabel("اسم الطالب").fill("طالب تجريبي");
    const input = page.getByLabel("رقم التواصل");
    await input.fill("51234567");
    await page.locator(".prd-details .prd-primary").click();
    assert.equal(submitted, null);
    assert.equal(await input.evaluate((e) => e.validity.valid), false);
    await input.fill("512345678");
    await page.locator(".prd-details .prd-primary").click();
    await page.waitForTimeout(500);
    assert.equal(submitted.phone, "+966512345678");
    console.log(
      "PASS: missing digit blocks submission; nine digits saved with +966",
    );
    await context.close();
    const ctx = await browser.newContext();
    await ctx.addInitScript(() =>
      sessionStorage.setItem(
        "zayd-public-reading-session",
        JSON.stringify({
          id: "00000000-0000-4000-8000-000000000001",
          token: "a".repeat(64),
        }),
      ),
    );
    const p = await ctx.newPage();
    await p.addInitScript(() => {
      const r = indexedDB.open("zayd-public-reading", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pending");
      r.onsuccess = () => {
        const t = r.result.transaction("pending", "readwrite");
        t.objectStore("pending").put(
          {
            sessionId: "00000000-0000-4000-8000-000000000001",
            requestId: "00000000-0000-4000-8000-000000000002",
            revision: 16,
            action: "finish",
            name: "طالب محفوظ",
            phone: "051234567",
          },
          "00000000-0000-4000-8000-000000000001",
        );
      };
    });
    await p.route("**/api/v1/public-reading/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(v),
      }),
    );
    await p.goto("http://127.0.0.1:5197/reading-demo");
    await p
      .getByRole("button", { name: "تعديل بيانات التواصل", exact: true })
      .waitFor();
    await p
      .getByRole("button", { name: "تعديل بيانات التواصل", exact: true })
      .click();
    await p.waitForTimeout(500);
    assert.equal(
      await p.locator(".prd-details .prd-primary").isDisabled(),
      false,
    );
    assert.equal(await p.getByLabel("اسم الطالب").inputValue(), "طالب محفوظ");
    console.log(
      "PASS: old saved contact request can be edited without losing lesson progress",
    );
    await ctx.close();
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
