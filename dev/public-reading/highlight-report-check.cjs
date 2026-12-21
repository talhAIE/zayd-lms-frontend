const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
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
    const ctx = await browser.newContext({ permissions: ["microphone"] });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:5197/reading-demo");
    await page.locator(".prd-lessons button").first().waitFor();
    await page
      .getByRole("button", { name: "ابدأ التجربة", exact: true })
      .click();
    const spoken = page.locator(".prd-spoken-word");
    await spoken.waitFor();
    const first = await spoken.textContent();
    await page.waitForFunction((first) => {
      const el = document.querySelector(".prd-spoken-word");
      return el && el.textContent !== first;
    }, first);
    assert.equal(await spoken.count(), 1);
    await page.screenshot({
      path: "dev/public-reading/test-results/timed-highlight.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "إيقاف مؤقت", exact: true }).click();
    assert.equal(await spoken.count(), 0);
    await page.getByRole("button", { name: "متابعة", exact: true }).click();
    await spoken.waitFor();
    const mic = page.getByRole("button", {
      name: "اضغط الميكروفون للقراءة",
      exact: true,
    });
    await mic.waitFor();
    await page.waitForFunction(
      () =>
        !document.querySelector('button[aria-label="اضغط الميكروفون للقراءة"]')
          ?.disabled,
    );
    assert.equal(await spoken.count(), 0);
    await mic.click();
    await page
      .getByRole("button", { name: "انتهيت من القراءة", exact: true })
      .waitFor();
    assert.equal(await spoken.count(), 0);
    await ctx.close();
    assert.deepEqual(errors, []);
    console.log(
      "PASS real timed narration: changing word highlight, pause clears, recording has no highlight",
    );
    const report = JSON.parse(
      fs.readFileSync(
        "../arabic-backend/tmp/public-reading/report-fixture.json",
      ),
    );
    const bytes = fs.readFileSync(
      "../arabic-backend/tmp/public-reading/improved-report.pdf",
    );
    for (const width of [1365, 390]) {
      const c = await browser.newContext({ viewport: { width, height: 900 } });
      const p = await c.newPage();
      let pdfRequests = 0,
        failPdf = true,
        releaseFailure;
      const gate = new Promise((resolve) => (releaseFailure = resolve));
      const errs = [];
      p.on("pageerror", (e) => errs.push(e.message));
      await p.route("**/api/v1/public-reading/**", async (route) => {
        const url = route.request().url();
        if (url.endsWith("/lessons"))
          return route.fulfill({
            json: [
              {
                id: "marathon-g3-v2",
                grade: 3,
                title: report.lesson,
                sentenceCount: 10,
                questionCount: 4,
              },
            ],
          });
        if (url.endsWith("/sessions"))
          return route.fulfill({
            json: {
              id: "11111111-1111-4111-8111-111111111111",
              token: "a".repeat(64),
              phase: "completed",
              reportId: report.id,
              revision: 0,
              sentence: null,
              question: null,
            },
          });
        if (new URL(url).pathname.endsWith("/pdf")) {
          pdfRequests++;
          if (failPdf) {
            await gate;
            return route.fulfill({ status: 503, json: { message: "busy" } });
          }
          return route.fulfill({ contentType: "application/pdf", body: bytes });
        }
        return route.fulfill({ json: report });
      });
      await p.goto("http://127.0.0.1:5197/reading-demo");
      await p
        .getByRole("button", { name: "ابدأ التجربة", exact: true })
        .click();
      await p.locator(".prd-report").waitFor();
      assert.equal(
        await p.locator(".prd-result-actions button").first().isDisabled(),
        true,
      );
      releaseFailure();
      await p
        .getByRole("button", { name: "إعادة تجهيز PDF", exact: true })
        .waitFor();
      failPdf = false;
      await p
        .getByRole("button", { name: "إعادة تجهيز PDF", exact: true })
        .click();
      const link = p.getByRole("link", {
        name: "تنزيل التقرير PDF",
        exact: true,
      });
      await link.waitFor();
      const href = await link.getAttribute("href");
      assert(href.startsWith("blob:"));
      assert((await link.getAttribute("download")).endsWith(".pdf"));
      const signature = await p.evaluate(
        async (u) =>
          new TextDecoder().decode(
            (await (await fetch(u)).arrayBuffer()).slice(0, 4),
          ),
        href,
      );
      assert.equal(signature, "%PDF");
      assert.equal(await p.locator(".pri-scores svg").count(), 4);
      assert.equal(await p.locator(".prd-answer").count(), 4);
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      assert(p.url().endsWith("/reading-demo"));
      assert(pdfRequests >= 2);
      assert.deepEqual(errs, []);
      await p.screenshot({
        path: `dev/public-reading/test-results/improved-report-${width}.png`,
        fullPage: true,
      });
      await p.getByRole("button", { name: "إغلاق", exact: true }).click();
      await p.locator(".prd-lessons").waitFor();
      await c.close();
      console.log(
        `PASS ${width}px report: visible during PDF preparation, failed request retry, blob download ready, no overflow`,
      );
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
