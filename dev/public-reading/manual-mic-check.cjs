const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    const ctx = await b.newContext({ permissions: ["microphone"] });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.micRequests = 0;
      const original = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      navigator.mediaDevices.getUserMedia = (...a) => {
        window.micRequests++;
        return original(...a);
      };
    });
    let recordings = 0;
    const state = {
      id: "11111111-1111-4111-8111-111111111111",
      revision: 0,
      title: "Demo",
      grade: 1,
      phase: "reading",
      index: 0,
      sentenceCount: 6,
      questionCount: 3,
      listened: false,
      sentence: {
        id: "s1",
        text: "I play with my friends.",
        imageKey: "image",
        audioKey: "audio",
      },
      question: null,
      reportId: null,
      notice: null,
    };
    await page.route("**/api/v1/public-reading/**", async (route) => {
      const r = route.request(),
        url = r.url();
      if (url.endsWith("/lessons"))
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
      if (url.endsWith("/sessions"))
        return route.fulfill({ json: { ...state, token: "a".repeat(64) } });
      if (url.endsWith("/audio")) {
        const wav = Buffer.alloc(3244);
        wav.write("RIFF");
        wav.writeUInt32LE(wav.length - 8, 4);
        wav.write("WAVE", 8);
        wav.write("fmt ", 12);
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(16000, 24);
        wav.writeUInt32LE(32000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36);
        wav.writeUInt32LE(3200, 40);
        return route.fulfill({ contentType: "audio/wav", body: wav });
      }
      if (url.endsWith("/image"))
        return route.fulfill({
          contentType: "image/png",
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==",
            "base64",
          ),
        });
      if (url.endsWith("/actions")) {
        state.listened = true;
        state.revision++;
        return route.fulfill({ json: state });
      }
      if (url.endsWith("/recording")) {
        recordings++;
        state.revision++;
        if (recordings === 1)
          state.notice = "القراءة غير صحيحة. اضغط الميكروفون وحاول مرة أخرى.";
        else {
          state.index = 1;
          state.listened = false;
          state.sentence = {
            ...state.sentence,
            id: "s2",
            text: "Next sentence.",
          };
          state.notice = "قراءة صحيحة! أحسنت، ننتقل إلى الجملة التالية.";
        }
        return route.fulfill({ json: state });
      }
      return route.fulfill({ json: state });
    });
    await page.goto("http://127.0.0.1:5197/reading-demo");
    await page
      .getByRole("button", { name: "ابدأ التجربة", exact: true })
      .click();
    const mic = page.getByRole("button", {
      name: "اضغط الميكروفون للقراءة",
      exact: true,
    });
    await mic.waitFor();
    await page.waitForTimeout(900);
    assert.equal(await mic.isEnabled(), true);
    assert.equal(await page.evaluate(() => window.micRequests), 0);
    assert.equal(recordings, 0);
    for (let i = 0; i < 2; i++) {
      await mic.click();
      const stop = page.getByRole("button", {
        name: "انتهيت من القراءة",
        exact: true,
      });
      await stop.waitFor();
      await page.waitForTimeout(300);
      await stop.click();
      if (i === 0) {
        await page.locator(".prd-verdict-wrong").waitFor();
        assert.equal(
          await page.getByText("الجملة 1 من 6", { exact: true }).count(),
          1,
        );
      } else {
        await page.locator(".prd-verdict-correct").waitFor();
        await page.getByText("الجملة 2 من 6", { exact: true }).waitFor();
      }
    }
    await page.waitForTimeout(700);
    assert.equal(await page.evaluate(() => window.micRequests), 2);
    assert.equal(recordings, 2);
    console.log(
      "PASS: no automatic mic, click-to-record, red wrong feedback stays, green correct feedback advances, next sentence waits for mic",
    );
    await ctx.close();
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
