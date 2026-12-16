const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const out = path.resolve("dev/public-reading/test-results");
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    downloadsPath: out,
    channel: process.env.PLAYWRIGHT_BROWSERS_PATH ? "chromium" : "chrome",
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    for (const viewport of [
      { width: 1365, height: 900 },
      { width: 390, height: 844 },
    ]) {
      const ctx = await browser.newContext({
        viewport,
        permissions: ["microphone"],
        acceptDownloads: true,
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => {
        if (m.type() === "error") console.log("Browser error", m.text());
      });
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => {
        if (r.url().endsWith("/pdf")) console.log("PDF HTTP", r.status());
      });
      page.on("requestfailed", (r) =>
        console.log(
          "Request failed",
          new URL(r.url()).pathname,
          r.failure()?.errorText,
        ),
      );
      await page.goto("http://127.0.0.1:5197/reading-demo");
      await page
        .getByRole("button", { name: "ابدأ التجربة", exact: true })
        .click();
      for (let i = 0; i < 6; i++) {
        await page
          .getByText(`الجملة ${i + 1} من 6`, { exact: true })
          .waitFor({ timeout: 30000 });
        await page
          .getByRole("button", { name: "اضغط الميكروفون للقراءة", exact: true })
          .click();

        await page
          .getByRole("button", { name: "انتهيت من القراءة", exact: true })
          .waitFor({ timeout: 30000 });
        await page.waitForTimeout(500);
        await page
          .getByRole("button", { name: "انتهيت من القراءة", exact: true })
          .click();
      }
      await page
        .getByRole("heading", { name: "اختبار الفهم", exact: true })
        .waitFor({ timeout: 30000 });
      await page.screenshot({
        path: path.join(out, `quiz-${viewport.width}.png`),
        fullPage: true,
      });
      for (let i = 0; i < 3; i++) {
        await page.getByText(`السؤال ${i + 1} من 3`, { exact: true }).waitFor();
        await page.locator(".prd-options button").first().click();
      }
      await page.getByLabel("اسم الطالب").fill("يامن محمد");
      await page.getByLabel("رقم التواصل").fill("512345678");
      await page
        .getByRole("button", { name: "إنشاء تقريري", exact: true })
        .click();
      await page
        .getByRole("heading", { name: "تقرير تقييم القراءة", exact: true })
        .waitFor({ timeout: 30000 });
      await page.getByText("يامن محمد", { exact: true }).waitFor();
      assert.equal(await page.locator(".prd-answer").count(), 3);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        ),
        false,
        "No horizontal overflow",
      );
      await page.screenshot({
        path: path.join(out, `report-${viewport.width}.png`),
        fullPage: true,
      });
      const downloaded = page.waitForEvent("download", { timeout: 60000 });
      const pdfHref = await page
        .getByRole("link", { name: "تنزيل التقرير PDF", exact: true })
        .getAttribute("href");
      await page
        .getByRole("link", { name: "تنزيل التقرير PDF", exact: true })
        .click();
      const file = await downloaded.catch(async (e) => {
        console.log(
          "PDF issue",
          await page.locator(".prd-alert").allTextContents(),
        );
        throw e;
      });
      const destination = path.join(out, `report-${viewport.width}.pdf`);
      try {
        await file.saveAs(destination);
      } catch (e) {
        if (process.env.PUBLIC_READING_REQUIRE_NATIVE_DOWNLOAD === "true")
          throw e;
        const response = await ctx.request.get(
          new URL(pdfHref, page.url()).href,
        );
        assert.equal(response.status(), 200);
        assert.match(response.headers()["content-type"], /application\/pdf/);
        assert.match(response.headers()["content-disposition"], /attachment/);
        fs.writeFileSync(destination, await response.body());
        console.log(
          "Native browser download unavailable in this host; PDF attachment HTTP response verified.",
        );
      }
      assert.equal(
        fs
          .readFileSync(path.join(out, `report-${viewport.width}.pdf`))
          .subarray(0, 4)
          .toString(),
        "%PDF",
      );
      await page.getByRole("button", { name: "إغلاق", exact: true }).click();
      await page
        .getByRole("heading", { name: "شكراً لمشاركتك!", exact: true })
        .waitFor();
      await page.reload();
      await page.locator(".prd-lessons button").nth(2).waitFor();
      assert.deepEqual(errors, []);
      console.log(
        `PASS ${viewport.width}: six readings, quiz, contact, report, PDF download, refresh, close`,
      );
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
