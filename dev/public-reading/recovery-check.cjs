const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_BROWSERS_PATH ? "chromium" : "chrome",
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    const context = await browser.newContext({
        permissions: ["microphone"],
        viewport: { width: 390, height: 844 },
      }),
      page = await context.newPage();
    let lost = false;
    await page.route(
      "**/public-reading/sessions/*/recording",
      async (route) => {
        const response = await route.fetch();
        assert.equal(response.status(), 200);
        lost = true;
        await route.abort("failed");
      },
    );
    await page.goto("http://127.0.0.1:5197/reading-demo");
    await page
      .getByRole("button", { name: "ابدأ التجربة", exact: true })
      .click();
    await page
      .getByRole("button", { name: "انتهيت من القراءة", exact: true })
      .waitFor({ timeout: 30000 });
    await page.waitForTimeout(500);
    await page
      .getByRole("button", { name: "انتهيت من القراءة", exact: true })
      .click();
    await page
      .getByRole("button", { name: "إعادة إرسال المحفوظ", exact: true })
      .waitFor({ timeout: 30000 });
    assert(lost);
    await page.reload();
    await page
      .getByText("الجملة 2 من 6", { exact: true })
      .waitFor({ timeout: 30000 });
    assert.equal(
      await page
        .getByRole("button", { name: "إعادة إرسال المحفوظ", exact: true })
        .count(),
      0,
    );
    await page.getByRole("button", { name: "متابعة", exact: true }).waitFor();
    await context.close();
    console.log(
      "PASS: lost recording reply + refresh reconciles committed sentence without duplicate upload",
    );
    const blocked = await browser.newContext({ permissions: ["microphone"] });
    await blocked.addInitScript(() => {
      const open = indexedDB.open.bind(indexedDB);
      indexedDB.open = function (name, ...args) {
        if (name === "zayd-public-reading")
          throw new DOMException("Unavailable", "QuotaExceededError");
        return open(name, ...args);
      };
    });
    const p = await blocked.newPage();
    let writes = 0;
    p.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/actions")) writes++;
    });
    await p.goto("http://127.0.0.1:5197/reading-demo");
    await p.getByRole("button", { name: "ابدأ التجربة", exact: true }).click();
    await p
      .getByRole("button", { name: "إعادة إرسال المحفوظ", exact: true })
      .waitFor({ timeout: 30000 });
    assert.equal(writes, 0);
    await blocked.close();
    console.log(
      "PASS: failed durable storage prevents dispatch and retains explicit retry",
    );
    const denied = await browser.newContext();
    await denied.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Denied", "NotAllowedError");
      };
    });
    const d = await denied.newPage();
    let starts = 0;
    d.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/sessions")) starts++;
    });
    await d.goto("http://127.0.0.1:5197/reading-demo");
    await d.getByRole("button", { name: "ابدأ التجربة", exact: true }).click();
    await d
      .getByText("اسمح باستخدام الميكروفون ثم أعد المحاولة.", { exact: true })
      .waitFor();
    assert.equal(starts, 0);
    await denied.close();
    console.log("PASS: denied microphone is localized and creates no session");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
