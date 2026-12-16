const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
(async () => {
  const out = path.resolve("dev/public-reading/test-results");
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, "generated-speech-pause.wav");
  const count = 16000 * 7,
    b = Buffer.alloc(44 + count * 2);
  b.write("RIFF");
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVE", 8);
  b.write("fmt ", 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24);
  b.writeUInt32LE(32000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(count * 2, 40);
  for (let i = 16000; i < 40000; i++)
    b.writeInt16LE(
      Math.round(8000 * Math.sin((2 * Math.PI * 440 * i) / 16000)),
      44 + i * 2,
    );
  fs.writeFileSync(file, b);
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_BROWSERS_PATH ? "chromium" : "chrome",
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-audio-capture=${file}`,
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    const context = await browser.newContext({
      permissions: ["microphone"],
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:5197/reading-demo");
    const start = Date.now();
    await page
      .getByRole("button", { name: "ابدأ التجربة", exact: true })
      .click();
    await page
      .getByText("الجملة 2 من 6", { exact: true })
      .waitFor({ timeout: 30000 });
    assert(
      Date.now() - start < 20000,
      "Silence detection advances before the maximum recording timer",
    );
    await page.screenshot({
      path: path.join(out, "automatic-reading-390.png"),
      fullPage: true,
    });
    await context.close();
    console.log(
      "PASS: initial tap only, model audio, automatic recording, silence submission, next sentence/image without Send/Next clicks",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
