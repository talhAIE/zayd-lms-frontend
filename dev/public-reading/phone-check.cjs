const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  });
  try {
    const context = await browser.newContext({ permissions: ["microphone"] });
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
      if (route.request().url().endsWith("/lessons"))
        return route.fulfill({
          json: [
            {
              id: "marathon-g1-v1",
              title: "Demo",
              grade: 1,
              sentenceCount: 6,
              questionCount: 3,
            },
          ],
        });
      if (route.request().url().endsWith("/sessions"))
        return route.fulfill({ json: { ...v, token: "a".repeat(64) } });
      if (route.request().method() === "POST")
        submitted = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(v),
      });
    });
    await page.goto("http://127.0.0.1:5197/reading-demo");
    await page
      .getByRole("button", { name: "ابدأ التجربة", exact: true })
      .click();
    await page.getByLabel("اسم الطالب").fill("طالب تجريبي");
    const input = page.getByLabel("رقم التواصل");
    await input.fill("41234567");
    await page.locator(".prd-details .prd-primary").click();
    assert.equal(submitted, null);
    assert.equal(await input.evaluate((e) => e.validity.valid), false);
    await input.fill("412345678");
    await page.locator(".prd-details .prd-primary").click();
    await page.waitForTimeout(500);
    assert.equal(submitted.phone, "+966412345678");
    console.log(
      "PASS: missing digit blocks submission; nine digits saved with +966",
    );
    await context.close();
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
