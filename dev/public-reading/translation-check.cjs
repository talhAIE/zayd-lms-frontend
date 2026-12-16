const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const base =
  process.env.READING_PREVIEW_URL || "http://127.0.0.1:5197/reading-demo";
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
    for (const translated of [false, true]) {
      const context = await browser.newContext({ permissions: ["microphone"] });
      await context.addInitScript(() =>
        sessionStorage.setItem(
          "zayd-public-reading-session",
          JSON.stringify({
            id: "00000000-0000-4000-8000-51234567801",
            token: "a".repeat(64),
          }),
        ),
      );
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const view = {
        id: "00000000-0000-4000-8000-51234567801",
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
      const report = {
        id: "b".repeat(48),
        name: "طالب تجريبي",
        phone: "512345678",
        createdAt: "2026-12-16T18:00:00Z",
        lesson: "Friends",
        grade: 1,
        sentenceCount: 6,
        recordingCount: 6,
        firstPassPercent: 100,
        accuracy: 90,
        fluency: 85,
        pronunciation: 88,
        quizCorrect: 3,
        quizTotal: 4,
        quizPercent: 75,
        proficiency: "أداء جيد في هذا النشاط",
        questions: Array.from({ length: 4 }, () => ({
          prompt: "What do kids do?",
          selected: "They play.",
          correctAnswer: "They play.",
          correct: true,
        })),
      };
      await page.route("**/api/v1/public-reading/**", async (route) => {
        const req = route.request();
        if (req.url().endsWith("/lessons"))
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
        if (req.url().endsWith("/sessions"))
          return route.fulfill({ json: { ...view, token: "a".repeat(64) } });
        let data = view;
        if (req.url().includes("/reports/")) data = report;
        else if (req.method() === "POST")
          data = {
            ...view,
            revision: 17,
            phase: "completed",
            reportId: report.id,
          };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(data),
        });
      });
      await page.goto(base);
      await page
        .getByRole("button", { name: "ابدأ التجربة", exact: true })
        .click();
      await page.getByLabel("اسم الطالب").fill("طالب تجريبي");
      await page.getByLabel("رقم التواصل").fill("512345678");
      if (translated)
        await page.evaluate(() => {
          const root = document.querySelector(".prd");
          const nodes = [];
          const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          while (w.nextNode())
            if (/[\u0600-\u06ff]/.test(w.currentNode.textContent))
              nodes.push(w.currentNode);
          for (const node of nodes) {
            const font = document.createElement("font");
            font.textContent = "Translated text";
            node.parentNode.replaceChild(font, node);
          }
        });
      await page.locator(".prd-details .prd-primary").click();
      await page.waitForTimeout(1500);
      console.log(
        JSON.stringify({
          translated,
          errors,
          reportVisible: await page.locator(".prd-report").count(),
          bodyLength: (await page.locator("body").innerText()).length,
        }),
      );
      if (process.env.REQUIRE_TRANSLATION_PASS === "true") {
        assert.equal(errors.length, 0);
        assert.equal(await page.locator(".prd-report").count(), 1);
        assert.equal(
          await page.locator("main").getAttribute("translate"),
          "no",
        );
        assert.equal(await page.locator("main").getAttribute("lang"), "ar");
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
