// Device/layout regression. Chromium uses real MediaRecorder + fake microphone.
// Windows WebKit lacks Web Audio/MediaRecorder, so its media lifecycle is simulated.
const { chromium, webkit } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const report = {
  id: "a".repeat(64),
  name: "طالب تجريبي",
  phone: "+966123456789",
  createdAt: "2026-12-17T00:00:00Z",
  lesson: "My Makkah Day and Big Dream",
  grade: 3,
  sentenceCount: 2,
  recordingCount: 3,
  firstPassPercent: 50,
  recordingSeconds: 3,
  accuracy: 85,
  fluency: 70,
  pronunciation: 80,
  quizCorrect: 1,
  quizTotal: 1,
  quizPercent: 100,
  proficiency: "أحسنت",
  sentences: [],
  questions: [
    {
      prompt: "Where does the boy live?",
      selected: "Makkah.",
      correctAnswer: "Makkah.",
      correct: true,
    },
  ],
};
fs.mkdirSync("dev/public-reading/test-results", { recursive: true });
// Render a valid synthetic PDF without relying on an ignored, previously saved report.
const originalDirectory = process.cwd();
let pdf;
try {
  process.chdir(path.resolve("../arabic-backend"));
  const { PublicReadingPdf } = require(
    path.resolve("dist/src/modules/public-reading/public-reading.report"),
  );
  pdf = new PublicReadingPdf().render(report);
} finally {
  process.chdir(originalDirectory);
}
const cases = [
  { label: "chrome-laptop", engine: "chrome", width: 1366, height: 768 },
  { label: "edge-laptop", engine: "msedge", width: 1280, height: 720 },
  {
    label: "tablet-portrait",
    engine: "chrome",
    width: 768,
    height: 1024,
    touch: true,
  },
  {
    label: "tablet-landscape",
    engine: "chrome",
    width: 1024,
    height: 768,
    touch: true,
  },
  {
    label: "android-tablet",
    engine: "chrome",
    width: 800,
    height: 1280,
    touch: true,
  },
  {
    label: "small-phone",
    engine: "chrome",
    width: 320,
    height: 568,
    touch: true,
  },
  {
    label: "webkit-tablet-portrait",
    engine: "webkit",
    width: 820,
    height: 1180,
    touch: true,
  },
  {
    label: "webkit-tablet-landscape",
    engine: "webkit",
    width: 1180,
    height: 820,
    touch: true,
  },
];
function wav() {
  const b = Buffer.alloc(16044);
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
  b.writeUInt32LE(16000, 40);
  return b;
}
(async () => {
  for (const spec of cases.filter(
    (c) => !process.env.DEVICE || c.label.includes(process.env.DEVICE),
  )) {
    const simulated = spec.engine === "webkit";
    const b = await (simulated ? webkit : chromium).launch(
      simulated
        ? { headless: true }
        : {
            channel: spec.engine,
            headless: true,
            args: [
              "--use-fake-ui-for-media-stream",
              "--use-fake-device-for-media-stream",
            ],
          },
    );
    try {
      const c = await b.newContext({
        viewport: { width: spec.width, height: spec.height },
        hasTouch: !!spec.touch,
        ...(!simulated ? { permissions: ["microphone"] } : {}),
      });
      const p = await c.newPage();
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript(
        ({ simulated }) => {
          window.deviceMicRequests = 0;
          window.deviceResumeFromTap = false;
          if (simulated) {
            class TestContext {
              state = "running";
              resume() {
                window.deviceResumeFromTap =
                  navigator.userActivation?.isActive ?? true;
                return Promise.resolve();
              }
              close() {
                this.state = "closed";
                return Promise.resolve();
              }
              createMediaStreamSource() {
                return { connect() {} };
              }
              createAnalyser() {
                return {
                  fftSize: 1024,
                  getByteTimeDomainData(a) {
                    a.fill(128);
                  },
                };
              }
            }
            class TestRecorder {
              static isTypeSupported(t) {
                return t === "audio/mp4";
              }
              state = "inactive";
              mimeType = "audio/mp4";
              start() {
                this.state = "recording";
              }
              stop() {
                this.state = "inactive";
                this.ondataavailable?.({
                  data: new Blob(["mp4 fixture"], { type: this.mimeType }),
                });
                this.onstop?.();
              }
            }
            window.AudioContext = TestContext;
            window.MediaRecorder = TestRecorder;
            Object.defineProperty(navigator, "mediaDevices", {
              value: {
                getUserMedia: async () => {
                  window.deviceMicRequests++;
                  return { active: true, getTracks: () => [{ stop() {} }] };
                },
              },
            });
            HTMLMediaElement.prototype.play = function () {
              setTimeout(() => this.onended?.(), 150);
              return Promise.resolve();
            };
            HTMLMediaElement.prototype.pause = function () {};
          } else {
            const gum = navigator.mediaDevices.getUserMedia.bind(
              navigator.mediaDevices,
            );
            navigator.mediaDevices.getUserMedia = (...a) => {
              window.deviceMicRequests++;
              return gum(...a);
            };
            const resume = AudioContext.prototype.resume;
            AudioContext.prototype.resume = function () {
              window.deviceResumeFromTap = navigator.userActivation.isActive;
              return resume.call(this);
            };
          }
        },
        { simulated },
      );
      let recordings = 0,
        finished = 0;
      const sentence = {
        id: "s1",
        text: "I get up at six o’clock every morning and get ready for a happy day in Makkah.",
        audioKey: "audio",
        imageKey: "image",
      };
      const state = {
        id: "11111111-1111-4111-8111-111111111111",
        revision: 0,
        phase: "reading",
        title: "My Makkah Day and Big Dream",
        grade: 3,
        index: 0,
        sentenceCount: 2,
        questionCount: 1,
        listened: false,
        sentence,
        question: null,
        reportId: null,
        notice: null,
      };
      await p.route("**/api/v1/public-reading/**", async (route) => {
        const u = new URL(route.request().url()).pathname;
        if (u.endsWith("/lessons"))
          return route.fulfill({
            json: [
              {
                id: "marathon-g3-v2",
                title: state.title,
                grade: 3,
                sentenceCount: 2,
                questionCount: 1,
              },
            ],
          });
        if (u.endsWith("/sessions"))
          return route.fulfill({ json: { ...state, token: "a".repeat(64) } });
        if (u.endsWith("/audio"))
          return route.fulfill({ contentType: "audio/wav", body: wav() });
        if (u.endsWith("/image"))
          return route.fulfill({
            contentType: "image/png",
            body: Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==",
              "base64",
            ),
          });
        if (u.endsWith("/recording")) {
          recordings++;
          state.revision++;
          const body = route.request().postDataBuffer().toString("latin1");
          assert(body.includes(simulated ? "mp4" : "webm"));
          if (recordings === 1)
            state.notice = "القراءة غير صحيحة. حاول مرة أخرى.";
          else if (recordings === 2) {
            state.index = 1;
            state.listened = false;
            state.sentence = { ...sentence, id: "s2" };
            state.notice = "قراءة صحيحة!";
          } else {
            state.phase = "quiz";
            state.index = 0;
            state.sentence = null;
            state.question = {
              id: "q1",
              prompt: "Where does the boy live?",
              options: [
                { id: "a", text: "Makkah." },
                { id: "b", text: "Riyadh." },
              ],
              imageKey: "image",
            };
            state.notice = "قراءة صحيحة!";
          }
          return route.fulfill({ json: state });
        }
        if (u.endsWith("/actions")) {
          const a = route.request().postDataJSON();
          state.revision++;
          if (a.action === "listen") state.listened = true;
          if (a.action === "answer") {
            state.phase = "details";
            state.question = null;
          }
          if (a.action === "finish") {
            assert.equal(a.phone, "+966123456789");
            finished++;
            state.phase = "completed";
            state.reportId = report.id;
          }
          return route.fulfill({ json: state });
        }
        if (u.endsWith("/pdf"))
          return route.fulfill({ contentType: "application/pdf", body: pdf });
        return route.fulfill({ json: report });
      });
      const press = async (locator) =>
        spec.touch ? locator.tap() : locator.click();
      const noOverflow = async () =>
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          spec.label + " overflow",
        );
      await p.goto("http://127.0.0.1:5197/reading-demo");
      await p.evaluate(async () => {
        const { pendingStore } =
          await import("/src/pages/public-reading/api.ts");
        const value = {
          sessionId: "device-store",
          requestId: "request",
          revision: 1,
          action: "record",
          audio: new Blob(["recovery audio"], { type: "audio/mp4" }),
          format: "mp4",
        };
        await pendingStore("put", "device-store", value);
        const restored = await pendingStore("get", "device-store");
        if (
          (await restored.audio.text()) !== "recovery audio" ||
          restored.audio.type !== "audio/mp4"
        )
          throw Error("Audio recovery roundtrip failed");
        await pendingStore("delete", "device-store");
      });
      await p.locator(".prd-lessons button").waitFor();
      await noOverflow();
      await press(p.getByRole("button", { name: "ابدأ التجربة", exact: true }));
      const mic = p.getByRole("button", {
        name: "اضغط الميكروفون للقراءة",
        exact: true,
      });
      await p.waitForFunction(
        () =>
          document.querySelector('button[aria-label="اضغط الميكروفون للقراءة"]')
            ?.disabled === false,
      );
      assert.equal(await p.evaluate(() => window.deviceMicRequests), 0);
      await noOverflow();
      if (spec.width >= 768) {
        const bounds = await mic.boundingBox();
        assert(
          bounds.y + bounds.height <= spec.height,
          spec.label + " microphone below fold",
        );
      }
      await p.screenshot({
        path: `dev/public-reading/test-results/${spec.label}-reading.png`,
        fullPage: true,
      });
      if (spec.label === "tablet-portrait") {
        await p.setViewportSize({ width: 1024, height: 768 });
        await noOverflow();
        assert.equal(await mic.isEnabled(), true);
        assert.equal(await p.evaluate(() => window.deviceMicRequests), 0);
        await p.setViewportSize({ width: spec.width, height: spec.height });
      }
      for (let i = 0; i < 3; i++) {
        await press(mic);
        const stop = p.getByRole("button", {
          name: "انتهيت من القراءة",
          exact: true,
        });
        await stop.waitFor();
        assert.equal(
          await p.evaluate(() => window.deviceResumeFromTap),
          true,
          "AudioContext must unlock during tap",
        );
        await p.waitForTimeout(300);
        await press(stop);
        if (i === 0) {
          try {
            await p.locator(".prd-verdict-wrong").waitFor();
          } catch (e) {
            console.log(
              "DEVICE ISSUE",
              await p.locator(".prd-alert").allTextContents(),
              errors,
            );
            await p.screenshot({
              path: "dev/public-reading/test-results/device-failure.png",
              fullPage: true,
            });
            throw e;
          }
        } else await p.locator(".prd-verdict-correct").waitFor();
      }
      await p.locator(".prd-options button").first().waitFor();
      await noOverflow();
      await press(p.locator(".prd-options button").first());
      await p.getByLabel("اسم الطالب").fill("طالب تجريبي");
      await p.getByLabel("رقم التواصل").fill("12345678");
      await press(p.getByRole("button", { name: "إنشاء تقريري", exact: true }));
      assert.equal(finished, 0);
      assert.equal(
        await p
          .getByLabel("رقم التواصل")
          .evaluate((el) => getComputedStyle(el).fontSize),
        "16px",
      );
      await p.getByLabel("رقم التواصل").fill("123456789");
      await press(p.getByRole("button", { name: "إنشاء تقريري", exact: true }));
      const link = p.getByRole("link", {
        name: "تنزيل التقرير PDF",
        exact: true,
      });
      await link.waitFor();
      await noOverflow();
      assert.equal(finished, 1);
      assert.equal(recordings, 3);
      assert.equal(await link.getAttribute("target"), "_blank");
      assert((await link.getAttribute("href")).startsWith("blob:"));
      const signature = await p.evaluate(
        async (u) =>
          new TextDecoder().decode(
            (await (await fetch(u)).arrayBuffer()).slice(0, 4),
          ),
        await link.getAttribute("href"),
      );
      assert.equal(signature, "%PDF");
      await p.screenshot({
        path: `dev/public-reading/test-results/${spec.label}-report.png`,
        fullPage: true,
      });
      await press(p.getByRole("button", { name: "إغلاق", exact: true }));
      await p.locator(".prd-lessons").waitFor();
      assert.deepEqual(errors, []);
      console.log(
        `PASS ${spec.label}: ${spec.width}x${spec.height}, ${spec.touch ? "tap" : "click"}, reading/wrong/correct/MCQ/contact/report/PDF${simulated ? " (media simulated)" : " (real recorder, fake microphone)"}`,
      );
      await c.close();
    } finally {
      await b.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
