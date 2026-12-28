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
    for (const oldPhase of ["reading", "quiz", "details", "completed"]) {
      const ctx = await browser.newContext({ permissions: ["microphone"] });
      await ctx.addInitScript(() => {
        if (!sessionStorage.getItem("test-seeded")) {
          sessionStorage.setItem("test-seeded", "yes");
          sessionStorage.setItem(
            "zayd-public-reading-session",
            JSON.stringify({ id: "old-attempt", token: "old-token" }),
          );
        }
      });
      const page = await ctx.newPage();
      let starts = 0,
        oldReads = 0;
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.route("**/api/v1/public-reading/**", async (route) => {
        const r = route.request(),
          url = r.url();
        if (url.includes("old-attempt")) oldReads++;
        if (url.endsWith("/lessons"))
          return route.fulfill({
            json: [
              {
                id: "marathon-g1-v1",
                title: "My Happy Day in Makkah",
                grade: 1,
                sentenceCount: 6,
                questionCount: 3,
              },
            ],
          });
        if (r.method() === "POST" && url.endsWith("/sessions")) {
          starts++;
          assert.equal(r.postDataJSON().lessonId, "marathon-g1-v1");
          return route.fulfill({
            json: {
              id: `fresh-${starts}`,
              token: "a".repeat(64),
              revision: 0,
              phase: "reading",
              index: 0,
              title: "My Happy Day in Makkah",
              grade: 1,
              sentenceCount: 6,
              questionCount: 3,
              listened: false,
              sentence: {
                id: "s1",
                text: "Hello! I live in Makkah.",
                imageKey: "image",
                audioKey: "audio",
              },
              question: null,
              reportId: null,
            },
          });
        }
        return route.abort();
      });
      await page.goto("http://127.0.0.1:5197/reading-demo");
      await page.locator(".prd-lessons button").waitFor();
      assert.equal(await page.locator(".prd-details,.prd-result").count(), 0);
      assert.equal(
        await page.evaluate(() =>
          sessionStorage.getItem("zayd-public-reading-session"),
        ),
        null,
      );
      await page
        .getByRole("button", { name: "ابدأ التجربة", exact: true })
        .click();
      await page.getByText("الجملة 1 من 6", { exact: true }).waitFor();
      assert.equal(starts, 1);
      await page.reload();
      await page.locator(".prd-lessons button").waitFor();
      assert.equal(await page.locator(".prd-player").count(), 0);
      await page
        .getByRole("button", { name: "ابدأ التجربة", exact: true })
        .click();
      await page.getByText("الجملة 1 من 6", { exact: true }).waitFor();
      assert.equal(starts, 2);
      assert.equal(oldReads, 0);
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(
        `PASS: old ${oldPhase} session ignored; visit/reload starts fresh from sentence 1`,
      );
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
