const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const out = path.resolve("dev/public-reading/test-results");
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    for (const grade of [1, 2, 3]) {
      const viewport =
        grade === 1
          ? { width: 1365, height: 900 }
          : { width: 390, height: 844 };
      const ctx = await browser.newContext({
        viewport,
        permissions: ["microphone"],
      });
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          this.playbackRate = 8;
          return play.call(this);
        };
      });
      // Desktop host intercepts network PDF responses. Verify the real API bytes
      // through APIRequest and deliver them to the same browser preparation flow.
      await page.route(/\/reports\/[^/]+\/pdf(?:\?.*)?$/, async (route) => {
        const res = await ctx.request.get(route.request().url());
        assert.equal(res.status(), 200);
        assert.match(res.headers()["content-disposition"], /^inline;/);
        await route.fulfill({
          status: 200,
          contentType: "application/pdf",
          body: await res.body(),
        });
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("http://127.0.0.1:5197/reading-demo");
      await page.locator(".prd-lessons button").nth(2).waitFor();
      assert.equal(await page.locator(".prd-lessons button").count(), 3);
      await page
        .locator(".prd-lessons button")
        .nth(grade - 1)
        .click();
      assert.equal(
        await page
          .locator(".prd-lessons button")
          .nth(grade - 1)
          .getAttribute("aria-pressed"),
        "true",
      );
      if (grade === 1)
        await page.screenshot({
          path: path.join(out, "marathon-chooser.png"),
          fullPage: true,
        });
      await page
        .getByRole("button", { name: "ابدأ التجربة", exact: true })
        .click();
      const sentences = [6, 8, 10][grade - 1],
        questions = [3, 3, 4][grade - 1];
      for (let i = 0; i < sentences; i++) {
        await page
          .getByText(`الجملة ${i + 1} من ${sentences}`, { exact: true })
          .waitFor({ timeout: 30000 });
        await page
          .getByRole("button", { name: "اضغط الميكروفون للقراءة", exact: true })
          .click();

        await page
          .getByRole("button", { name: "انتهيت من القراءة", exact: true })
          .waitFor({ timeout: 30000 });
        await page.waitForTimeout(300);
        if (i === 0)
          await page.screenshot({
            path: path.join(out, `marathon-g${grade}-reading.png`),
            fullPage: true,
          });
        await page
          .getByRole("button", { name: "انتهيت من القراءة", exact: true })
          .click();
      }
      for (let i = 0; i < questions; i++) {
        await page
          .getByText(`السؤال ${i + 1} من ${questions}`, { exact: true })
          .waitFor({ timeout: 30000 });
        await page.locator(".prd-options button").first().click();
      }
      await page.getByLabel("اسم الطالب").fill("طالب تجريبي");
      await page.getByLabel("رقم التواصل").fill("512345678");
      await page
        .getByRole("button", { name: "إنشاء تقريري", exact: true })
        .click();
      await page.locator(".prd-report").waitFor();
      assert.equal(await page.locator(".prd-answer").count(), questions);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.screenshot({
        path: path.join(out, `marathon-g${grade}-report.png`),
        fullPage: true,
      });
      await page
        .getByRole("link", { name: "تنزيل التقرير PDF", exact: true })
        .waitFor({ timeout: 60000 });
      const href = await page
        .getByRole("link", { name: "تنزيل التقرير PDF", exact: true })
        .getAttribute("href");
      assert(href.startsWith("blob:"));
      const bytes = Buffer.from(
        await page.evaluate(
          async (href) =>
            Array.from(new Uint8Array(await (await fetch(href)).arrayBuffer())),
          href,
        ),
      );
      assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
      fs.writeFileSync(path.join(out, `marathon-g${grade}.pdf`), bytes);
      await page.getByRole("button", { name: "إغلاق", exact: true }).click();
      await page.locator(".prd-lessons button").nth(2).waitFor();
      await page.reload();
      await page.locator(".prd-lessons button").nth(2).waitFor();
      assert.equal(await page.locator(".prd-report,.prd-details").count(), 0);
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(
        `PASS Grade ${grade}: chooser, ${sentences} source sentences/images/audio, ${questions} MCQs, report/PDF, refresh and return to chooser`,
      );
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
