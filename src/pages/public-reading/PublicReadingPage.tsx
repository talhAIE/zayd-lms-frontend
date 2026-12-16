import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Mic,
  Headphones,
  ArrowLeft,
  Check,
  Download,
  X,
  LoaderCircle,
  RotateCcw,
  Pause,
  Play,
} from "lucide-react";
import {
  request,
  pendingStore,
  publicReadingBase,
  type DemoView,
  type Pending,
  type Report,
  type ReadingLesson,
} from "./api";
import "./public-reading.css";
import { PublicReadingBoundary } from "./PublicReadingBoundary";
import { normalizeSaudiMobile } from "./phone";

const savedKey = "zayd-public-reading-session";
type Credential = { id: string; token: string };
export default function PublicReadingPage() {
  const location = useLocation();
  return (
    <PublicReadingBoundary key={location.key}>
      <PublicReadingExperience />
    </PublicReadingBoundary>
  );
}
function PublicReadingExperience() {
  const [readingResult, setReadingResult] = useState<{
    correct: boolean;
    text: string;
  } | null>(null);
  const [lessons, setLessons] = useState<ReadingLesson[]>([]),
    [selectedLesson, setSelectedLesson] = useState(""),
    [catalogLoading, setCatalogLoading] = useState(true);
  const [view, setView] = useState<DemoView | null>(null),
    [report, setReport] = useState<Report | null>(null),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false),
    [mode, setMode] = useState<
      "idle" | "listening" | "recording" | "checking" | "paused"
    >("idle"),
    [image, setImage] = useState(""),
    [pending, setPending] = useState<Pending | null>(null),
    [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [closed, setClosed] = useState(false);
  const owner = useRef<Credential | null>(null),
    current = useRef<DemoView | null>(null),
    stream = useRef<MediaStream | null>(null),
    audio = useRef<HTMLAudioElement | null>(null),
    recorder = useRef<MediaRecorder | null>(null),
    frame = useRef<number>(),
    context = useRef<AudioContext | null>(null),
    mounted = useRef(true),
    lock = useRef(false),
    generation = useRef(0),
    urls = useRef(new Set<string>()),
    capture = useRef<() => void>(() => {}),
    running = useRef(false);
  const adopt = useCallback((v: DemoView) => {
    current.current = v;
    setView(v);
  }, []);
  function blobUrl(blob: Blob) {
    const url = URL.createObjectURL(blob);
    urls.current.add(url);
    return url;
  }
  const stop = useCallback(() => {
    generation.current++;
    running.current = false;
    audio.current?.pause();
    if (audio.current) audio.current.onended = null;
    if (frame.current) cancelAnimationFrame(frame.current);
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    recorder.current = null;
    void context.current?.close();
    context.current = null;
  }, []);
  const release = useCallback(() => {
    stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, [stop]);
  function primeAudio() {
    stop();
    // Unlock the same media element on a direct tap before any network await.
    const bytes = new ArrayBuffer(364),
      v = new DataView(bytes);
    const word = (o: number, s: string) => {
      for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
    };
    word(0, "RIFF");
    v.setUint32(4, 356, true);
    word(8, "WAVE");
    word(12, "fmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true);
    v.setUint32(28, 32000, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    word(36, "data");
    v.setUint32(40, 320, true);
    const a = audio.current ?? new Audio();
    audio.current = a;
    a.src = blobUrl(new Blob([bytes], { type: "audio/wav" }));
    void a.play().catch(() => undefined);
  }
  async function transmit(p: Pending) {
    const c = owner.current;
    if (!c || lock.current) return;
    lock.current = true;
    setBusy(true);
    setIssue("");
    setMode("checking");
    setPending(p);
    try {
      await pendingStore("put", c.id, p);
      if (!mounted.current) return;
      setPending(p);
      let body: unknown;
      const { audio: blob, sessionId: _, ...data } = p;
      if (blob) {
        const form = new FormData();
        for (const [k, v] of Object.entries(data))
          if (v !== undefined) form.append(k, String(v));
        form.append("audio", blob, `reading.${p.format}`);
        body = form;
      } else body = data;
      const v = await request<DemoView>(
        `/sessions/${c.id}/${blob ? "recording" : "actions"}`,
        c.token,
        body,
      );
      await pendingStore("delete", c.id);
      if (!mounted.current) return;
      setPending(null);
      if (p.action === "record") {
        const previous = current.current;
        const correct =
          !!previous && (v.phase !== "reading" || v.index > previous.index);
        setReadingResult({
          correct,
          text:
            v.notice ??
            (correct ? "قراءة صحيحة!" : "القراءة غير صحيحة. حاول مرة أخرى."),
        });
        if (correct) {
          await new Promise((resolve) => setTimeout(resolve, 1400));
          if (!mounted.current) return;
        }
      }
      adopt(v);
      setMode("idle");
    } catch (e) {
      if ((e as Error & { status?: number }).status === 400) {
        await pendingStore("delete", c.id).catch(() => undefined);
        if (mounted.current) setPending(null);
      }
      if (mounted.current) {
        setIssue((e as Error).message);
        setMode("paused");
      }
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  function intent(action: Pending["action"], extra: Partial<Pending> = {}) {
    const v = current.current;
    if (!v || !owner.current) return;
    void transmit({
      sessionId: v.id,
      requestId: crypto.randomUUID(),
      revision: v.revision,
      action,
      ...extra,
    });
  }
  useEffect(() => {
    mounted.current = true;
    // A route visit/reload always begins a new attempt. Keep persisted reports intact.
    try {
      const previous = JSON.parse(
        sessionStorage.getItem(savedKey) || "null",
      ) as Credential | null;
      sessionStorage.removeItem(savedKey);
      if (previous?.id)
        void pendingStore("delete", previous.id).catch(() => undefined);
    } catch {
      /* Storage may be unavailable; no prior attempt is restored. */
    }
    owner.current = null;
    current.current = null;
    return () => {
      mounted.current = false;
      release();
      for (const url of urls.current) URL.revokeObjectURL(url);
      urls.current.clear();
    };
  }, [adopt, release]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        release();
        setMode("paused");
      }
    };
    const offline = () => {
      release();
      setMode("paused");
      setIssue("انقطع الاتصال. سيبقى التقدم المحفوظ متاحاً عند عودة الشبكة.");
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("offline", offline);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("offline", offline);
    };
  }, [release]);
  useEffect(() => {
    if (!view?.reportId) return;
    release();
    const abort = new AbortController();
    void request<Report>(
      `/reports/${view.reportId}`,
      undefined,
      undefined,
      false,
      abort.signal,
    )
      .then((r) => {
        if (!abort.signal.aborted) setReport(r);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setIssue((e as Error).message);
      });
    return () => abort.abort();
  }, [view?.reportId, release]);
  useEffect(() => {
    if (view && view.phase !== "reading") release();
  }, [view, release]);
  useEffect(() => {
    const key = view?.sentence?.imageKey ?? view?.question?.imageKey;
    if (!key || !owner.current) return;
    const abort = new AbortController(),
      c = owner.current;
    setImage("");
    void request<Blob>(
      `/sessions/${c.id}/media/${key}`,
      c.token,
      undefined,
      true,
      abort.signal,
    )
      .then((blob) => {
        if (!abort.signal.aborted) setImage(blobUrl(blob));
      })
      .catch((e) => {
        if (!abort.signal.aborted) setIssue((e as Error).message);
      });
    return () => abort.abort();
  }, [view?.sentence?.id, view?.question?.id]);
  useEffect(() => {
    if (view) {
      setCatalogLoading(false);
      return;
    }
    const abort = new AbortController();
    setCatalogLoading(true);
    void request<ReadingLesson[]>(
      "/lessons",
      undefined,
      undefined,
      false,
      abort.signal,
    )
      .then((list) => {
        if (abort.signal.aborted) return;
        if (!Array.isArray(list)) throw new Error("تعذر تحميل الدروس.");
        setLessons(list);
        setSelectedLesson((previous) =>
          list.some((l) => l.id === previous) ? previous : (list[0]?.id ?? ""),
        );
      })
      .catch((e) => {
        if (!abort.signal.aborted) setIssue((e as Error).message);
      })
      .finally(() => {
        if (!abort.signal.aborted) setCatalogLoading(false);
      });
    return () => abort.abort();
  }, [view?.id]);
  async function begin() {
    if (!selectedLesson || !lessons.some((l) => l.id === selectedLesson)) {
      setIssue("اختر الدرس أولاً.");
      return;
    }
    setIssue("");
    setBusy(true);
    try {
      primeAudio();
      if (!mounted.current) {
        release();
        return;
      }
      const v = await request<DemoView>("/sessions", undefined, {
        lessonId: selectedLesson,
      });
      if (!mounted.current) {
        release();
        return;
      }
      if (!v.token) throw new Error("تعذر بدء الجلسة.");
      const c = { id: v.id, token: v.token };
      sessionStorage.setItem(savedKey, JSON.stringify(c));
      owner.current = c;
      setClosed(false);
      adopt(v);
    } catch (e) {
      release();
      setIssue(
        e instanceof DOMException
          ? "اسمح باستخدام الميكروفون ثم أعد المحاولة."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  async function resume() {
    setIssue("");
    try {
      primeAudio();
      if (!mounted.current) {
        release();
        return;
      }
      setMode("idle");
      if (current.current?.listened) setMode("idle");
      else void playSentence();
    } catch {
      setIssue("اسمح باستخدام الميكروفون ثم أعد المحاولة.");
    }
  }
  async function recordOnClick() {
    if (
      busy ||
      pending ||
      mode === "recording" ||
      mode === "listening" ||
      !current.current?.listened
    )
      return;
    stop();
    setIssue("");
    setReadingResult(null);
    setBusy(true);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!mounted.current || document.hidden) {
        release();
        return;
      }
      capture.current();
    } catch {
      setIssue("اسمح باستخدام الميكروفون ثم اضغط عليه للمحاولة مجدداً.");
      setMode("idle");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function playSentence() {
    const v = current.current,
      c = owner.current;
    if (!v?.sentence || !c || lock.current || pending) return;
    stop();
    running.current = true;
    const epoch = generation.current;
    setMode("listening");
    try {
      const blob = await request<Blob>(
        `/sessions/${c.id}/media/${v.sentence.audioKey}`,
        c.token,
        undefined,
        true,
      );
      if (epoch !== generation.current || !mounted.current) return;
      const a = audio.current ?? new Audio();
      a.src = blobUrl(blob);
      audio.current = a;
      a.onended = () => {
        if (epoch !== generation.current) return;
        setMode("idle");
        if (!v.listened) intent("listen");
      };
      await a.play();
    } catch {
      if (epoch === generation.current) {
        setMode("paused");
        setIssue("اضغط متابعة للسماح بتشغيل الصوت.");
      }
    }
  }
  capture.current = () => {
    if (!stream.current?.active || lock.current || pending || document.hidden) {
      setMode("paused");
      return;
    }
    const v = current.current;
    if (!v?.sentence || !v.listened) return;
    stop();
    running.current = true;
    const epoch = generation.current;
    try {
      const mime = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/webm",
      ].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(
        stream.current,
        mime ? { mimeType: mime } : undefined,
      );
      recorder.current = rec;
      const chunks: BlobPart[] = [];
      let bytes = 0;
      rec.ondataavailable = (e) => {
        if (e.data.size) {
          chunks.push(e.data);
          bytes += e.data.size;
          if (bytes > 8 * 1024 * 1024 && rec.state === "recording") rec.stop();
        }
      };
      rec.onstop = () => {
        if (epoch !== generation.current) return;
        if (frame.current) cancelAnimationFrame(frame.current);
        void context.current?.close();
        context.current = null;
        stream.current?.getTracks().forEach((t) => t.stop());
        stream.current = null;
        setMode("checking");
        const blob = new Blob(chunks, { type: rec.mimeType });
        if (blob.size > 8 * 1024 * 1024) {
          setIssue("التسجيل طويل جداً. حاول بجملة قصيرة.");
          setMode("paused");
          return;
        }
        const format = rec.mimeType.includes("mp4")
          ? "mp4"
          : rec.mimeType.includes("ogg")
            ? "ogg"
            : "webm";
        intent("record", { audio: blob, format });
      };
      rec.start(250);
      setMode("recording");
      const ctx = new AudioContext();
      context.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream.current).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let heard = false,
        last = performance.now();
      const started = last;
      const detect = () => {
        if (epoch !== generation.current || rec.state !== "recording") return;
        analyser.getByteTimeDomainData(data);
        const rms = Math.sqrt(
          data.reduce((sum, n) => sum + ((n - 128) / 128) ** 2, 0) /
            data.length,
        );
        const now = performance.now();
        if (rms > 0.018) {
          heard = true;
          last = now;
        }
        if (
          (heard && now - last > 1600 && now - started > 2200) ||
          now - started > 20000
        ) {
          rec.stop();
          return;
        }
        frame.current = requestAnimationFrame(detect);
      };
      detect();
    } catch {
      setMode("paused");
      setIssue("تعذر بدء التسجيل. تحقق من إذن الميكروفون.");
    }
  };
  useEffect(() => {
    if (
      !view ||
      view.phase !== "reading" ||
      busy ||
      pending ||
      mode === "paused"
    )
      return;
    if (!view.listened) void playSentence();
    // A saved revision triggers exactly one next action; manual pause is preserved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.revision, view?.id, busy, pending]);
  async function refresh() {
    const c = owner.current;
    if (!c) return;
    setBusy(true);
    try {
      const v = await request<DemoView>(`/sessions/${c.id}`, c.token);
      adopt(v);
      if (pending && v.revision > pending.revision) {
        await pendingStore("delete", c.id);
        setPending(null);
      }
      setIssue("");
      setMode("paused");
    } catch (e) {
      setIssue((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function close() {
    release();
    sessionStorage.removeItem(savedKey);
    owner.current = null;
    current.current = null;
    setReport(null);
    setView(null);
    setName("");
    setPhone("");
    setClosed(true);
    setIssue("");
    setPending(null);
  }
  async function editContact() {
    const c = owner.current;
    if (!c || !pending || pending.action !== "finish" || busy) return;
    setBusy(true);
    try {
      const latest = await request<DemoView>(`/sessions/${c.id}`, c.token);
      adopt(latest);
      if (latest.phase === "details" || latest.phase === "completed") {
        await pendingStore("delete", c.id);
        setPending(null);
        setIssue("");
      }
    } catch (e) {
      setIssue((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const paused = mode === "paused";
  return (
    <main className="prd notranslate" dir="rtl" lang="ar" translate="no">
      <header className="prd-nav">
        <a href="/reading-demo" aria-label="زيد">
          <img src="/favicons/zayd-logo.png" alt="زيد" />
        </a>
        <span>رحلة صغيرة · إنجاز كبير</span>
        <span className="prd-pill">تجربة القراءة</span>
      </header>
      <div className="prd-wrap">
        {readingResult && (
          <div
            role="status"
            className={`prd-verdict ${readingResult.correct ? "prd-verdict-correct" : "prd-verdict-wrong"}`}
          >
            <strong>
              {readingResult.correct ? "✓ قراءة صحيحة" : "✗ حاول مرة أخرى"}
            </strong>
            <span>{readingResult.text}</span>
          </div>
        )}
        {issue && (
          <div className="prd-alert" role="alert">
            {issue}
            {pending && (
              <button disabled={busy} onClick={() => void transmit(pending)}>
                إعادة إرسال المحفوظ
              </button>
            )}
            {pending?.action === "finish" && view?.phase === "details" && (
              <button disabled={busy} onClick={() => void editContact()}>
                تعديل بيانات التواصل
              </button>
            )}
            {view && !report && (
              <button disabled={busy} onClick={() => void refresh()}>
                تحديث التقدم
              </button>
            )}
            {!view && owner.current && (
              <button onClick={close}>بدء من جديد</button>
            )}
          </div>
        )}
        {!view ? (
          <section key="welcome" className="prd-welcome">
            <div className="prd-eyebrow">مع زيد، أستطيع أن أقرأ</div>
            <h1>{closed ? "شكراً لمشاركتك!" : "استمع. اقرأ. تألّق."}</h1>
            <p>
              اختر أحد دروس الصفوف الأول والثاني والثالث، مع صور وأسئلة فهم.
              <br />
              استمع إلى الجملة ثم اقرأها. سننتقل معك تلقائياً.
            </p>
            <div className="prd-intro-icons">
              <span>
                <Headphones />
                استمع
              </span>
              <span>
                <Mic />
                اقرأ
              </span>
              <span>
                <Check />
                اختبر فهمك
              </span>
            </div>
            <div className="prd-lessons" role="group" aria-label="اختر الدرس">
              {catalogLoading ? (
                <p role="status">جارٍ تحميل الدروس…</p>
              ) : (
                lessons.map((lesson) => (
                  <button
                    key={lesson.id}
                    type="button"
                    aria-pressed={selectedLesson === lesson.id}
                    onClick={() => setSelectedLesson(lesson.id)}
                    disabled={busy}
                  >
                    <span>الصف {lesson.grade}</span>
                    <strong dir="ltr">{lesson.title}</strong>
                    <small>
                      {lesson.sentenceCount} جمل · {lesson.questionCount} أسئلة
                    </small>
                  </button>
                ))
              )}
            </div>
            <button
              className="prd-primary"
              disabled={busy || catalogLoading || !selectedLesson}
              onClick={() => void begin()}
            >
              {busy ? <LoaderCircle className="prd-spin" /> : <Play />}
              <span>{busy ? "جارٍ الاستعداد…" : "ابدأ التجربة"}</span>
            </button>
            <small>
              اضغط الميكروفون عندما تكون مستعداً للقراءة. لا يتطلب تسجيل دخول.
            </small>
          </section>
        ) : report ? (
          <section key="report" className="prd-result">
            <div className="prd-report" dir="rtl">
              <div className="prd-report-head">
                <img src="/favicons/zayd-logo.png" alt="زيد" />
                <div>
                  <span className="prd-eyebrow">كل خطوة تستحق أن تُروى</span>
                  <h1>تقرير تقييم القراءة</h1>
                  <p>تجربة القراءة المبسطة · الصف {report.grade}</p>
                </div>
              </div>
              <div className="prd-person">
                <div>
                  <h2>{report.name}</h2>
                  <p dir="ltr">{report.phone}</p>
                </div>
                <div>
                  <strong>{report.proficiency}</strong>
                  <p>
                    {new Date(report.createdAt).toLocaleDateString("ar-SA")}
                  </p>
                </div>
              </div>
              <div className="prd-stats">
                <div>
                  <strong>{report.sentenceCount}</strong>
                  <span>جمل مكتملة</span>
                </div>
                <div>
                  <strong>{report.recordingCount}</strong>
                  <span>محاولات مسجلة</span>
                </div>
                <div>
                  <strong>
                    {report.quizCorrect} / {report.quizTotal}
                  </strong>
                  <span>إجابات صحيحة</span>
                </div>
              </div>
              <h2>مؤشرات القراءة</h2>
              <div className="prd-scores">
                {[
                  ["دقة القراءة", report.accuracy],
                  ["الطلاقة", report.fluency],
                  ["النطق", report.pronunciation],
                  ["النجاح من المحاولة الأولى", report.firstPassPercent],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <meter
                      min="0"
                      max="100"
                      value={typeof value === "number" ? value : 0}
                    />
                    <strong>{value === null ? "غير متاح" : `${value}%`}</strong>
                  </div>
                ))}
              </div>
              <p className="prd-note">
                مؤشرات آلية لهذا النشاط وليست تشخيصاً أو تصنيفاً لغوياً
                معيارياً.
              </p>
              <h2>نتائج أسئلة الفهم</h2>
              {report.questions.map((q, i) => (
                <article className="prd-answer" key={i}>
                  <strong className={q.correct ? "prd-good" : "prd-wrong"}>
                    السؤال {i + 1} · {q.correct ? "صحيح" : "غير صحيح"}
                  </strong>
                  <p dir="ltr">{q.prompt}</p>
                  <div>
                    <span>
                      إجابتك: <b dir="ltr">{q.selected}</b>
                    </span>
                    <span>
                      الإجابة الصحيحة: <b dir="ltr">{q.correctAnswer}</b>
                    </span>
                  </div>
                </article>
              ))}
              <h2>خطوتك القادمة</h2>
              <p>
                أعد الاستماع إلى الجمل، واقرأ بصوت واضح، وراجع إجابات الفهم.
                الممارسة القصيرة والمتكررة تساعدك على التقدم.
              </p>
              <p className="prd-note">
                لا نقيس الثقة أو التعبير، ولا نفترض نتائج لم تُسجّل.
              </p>
            </div>
            <div className="prd-result-actions">
              <a
                className="prd-primary"
                href={`${publicReadingBase}/reports/${report.id}/pdf`}
                rel="noopener noreferrer"
                download
              >
                <Download />
                تنزيل التقرير PDF
              </a>
              <button className="prd-secondary" onClick={close}>
                <X />
                إغلاق
              </button>
            </div>
          </section>
        ) : view.phase === "completed" ? (
          <section key="report-loading" className="prd-card">
            <LoaderCircle className="prd-spin" />
            <h1>جارٍ إعداد تقريرك…</h1>
            <button
              onClick={() =>
                void request<Report>(`/reports/${view.reportId}`).then(
                  setReport,
                )
              }
            >
              إعادة المحاولة
            </button>
          </section>
        ) : view.phase === "details" ? (
          <section key="details" className="prd-details prd-card">
            <div className="prd-success">
              <Check />
            </div>
            <h1>أحسنت، أكملت الرحلة!</h1>
            <p>أضف الاسم ورقم التواصل ليظهر تقريرك الشخصي.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const full = normalizeSaudiMobile(phone);
                if (!full) {
                  setIssue("أدخل ٩ أرقام بعد رمز الدولة +966.");
                  return;
                }
                intent("finish", { name, phone: full });
              }}
            >
              <label>
                اسم الطالب
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                رقم التواصل
                <span className="prd-phone" dir="ltr">
                  <span aria-hidden="true">+966</span>
                  <input
                    required
                    type="tel"
                    dir="ltr"
                    inputMode="numeric"
                    pattern="[0-9]{9}"
                    minLength={9}
                    maxLength={9}
                    autoComplete="tel-national"
                    placeholder="XXXXXXXXX"
                    title="٩ أرقام"
                    value={phone}
                    onChange={(e) => {
                      const value = e.target.value;
                      setPhone(
                        normalizeSaudiMobile(value)?.slice(4) ??
                          value
                            .replace(/[٠-٩۰-۹]/g, (c) =>
                              String(
                                c.charCodeAt(0) - (c <= "٩" ? 0x660 : 0x6f0),
                              ),
                            )
                            .replace(/[^0-9]/g, ""),
                      );
                    }}
                    onPaste={(e) => {
                      const normalized = normalizeSaudiMobile(
                        e.clipboardData.getData("text"),
                      );
                      if (normalized) {
                        e.preventDefault();
                        setPhone(normalized.slice(4));
                      }
                    }}
                  />
                </span>
                <span className="prd-note">
                  أدخل ٩ أرقام. سيُحفظ الرقم كاملاً مع +966.
                </span>
              </label>
              <p className="prd-note">
                عند إنشاء التقرير، سيُحفظ الاسم والرقم والنتائج لدى الجهة
                المنظمة لأغراض التقييم والمتابعة. يُفضّل إدخال رقم ولي الأمر.
              </p>
              <button className="prd-primary" disabled={busy || !!pending}>
                {busy ? <LoaderCircle className="prd-spin" /> : <ArrowLeft />}
                <span>إنشاء تقريري</span>
              </button>
            </form>
          </section>
        ) : view.phase === "quiz" ? (
          <section key="quiz" className="prd-quiz prd-card">
            <span className="prd-eyebrow">لنرَ ماذا تعلمت</span>
            <h1>اختبار الفهم</h1>
            <p>
              السؤال {view.index + 1} من {view.questionCount}
            </p>
            <div className="prd-progress">
              <i
                style={{ width: `${(view.index / view.questionCount) * 100}%` }}
              />
            </div>
            {image && (
              <img className="prd-quiz-image" src={image} alt="صورة السؤال" />
            )}
            <h2 dir="ltr">{view.question?.prompt}</h2>
            <div className="prd-options">
              {view.question?.options.map((o, i) => (
                <button
                  disabled={busy || !!pending}
                  key={o.id}
                  onClick={() => intent("answer", { value: o.id })}
                >
                  <span>{String.fromCharCode(65 + i)}</span>
                  <b dir="ltr">{o.text}</b>
                  <ArrowLeft />
                </button>
              ))}
            </div>
            <small>اختر إجابة واحدة للانتقال إلى السؤال التالي.</small>
          </section>
        ) : (
          <section key="reading" className="prd-player">
            <div className="prd-player-title">
              <div>
                <span className="prd-eyebrow">
                  الصف {view.grade} · <span dir="ltr">{view.title}</span>
                </span>
                <h1>هيا نقرأ معاً</h1>
              </div>
              <span className="prd-pill">
                الجملة {view.index + 1} من {view.sentenceCount}
              </span>
            </div>
            <div className="prd-progress">
              <i
                style={{ width: `${(view.index / view.sentenceCount) * 100}%` }}
              />
            </div>
            <div className="prd-scene">
              <div className="prd-picture">
                {image ? (
                  <img src={image} alt="صورة الجملة الحالية" />
                ) : (
                  <LoaderCircle className="prd-spin" />
                )}
              </div>
              <div className="prd-reading">
                <div className={`prd-orb prd-orb-${mode}`}>
                  {mode === "checking" ? (
                    <LoaderCircle className="prd-spin" />
                  ) : mode === "recording" ? (
                    <Mic />
                  ) : (
                    <Headphones />
                  )}
                </div>
                <span className="prd-eyebrow">
                  {mode === "checking"
                    ? "زيد يستمع إلى قراءتك"
                    : mode === "recording"
                      ? "دورك الآن، اقرأ بصوت واضح"
                      : mode === "listening"
                        ? "استمع إلى زيد"
                        : "خذ وقتك، ثم تابع"}
                </span>
                <h2 dir="ltr">{view.sentence?.text}</h2>
                <p role="status">
                  استمع إلى الجملة، ثم اضغط على الميكروفون لتسجيل قراءتك.
                </p>
                {paused ? (
                  <button
                    className="prd-primary"
                    disabled={busy || !!pending}
                    onClick={() => void resume()}
                  >
                    <Play />
                    متابعة
                  </button>
                ) : (
                  <div className="prd-player-controls">
                    {mode !== "recording" && (
                      <button
                        type="button"
                        className="prd-primary"
                        aria-label="اضغط الميكروفون للقراءة"
                        disabled={
                          busy ||
                          !!pending ||
                          !view.listened ||
                          mode === "listening"
                        }
                        onClick={() => void recordOnClick()}
                      >
                        <Mic />
                        اضغط للتحدث
                      </button>
                    )}
                    <button
                      className="prd-secondary"
                      disabled={busy || !!pending}
                      onClick={() => {
                        release();
                        setMode("paused");
                      }}
                    >
                      <Pause />
                      إيقاف مؤقت
                    </button>
                    {mode === "recording" && (
                      <button
                        className="prd-secondary"
                        onClick={() =>
                          recorder.current?.state === "recording" &&
                          recorder.current.stop()
                        }
                      >
                        <Check />
                        انتهيت من القراءة
                      </button>
                    )}
                    {mode === "idle" && (
                      <button
                        disabled={busy || !!pending}
                        className="prd-secondary"
                        onClick={() => void playSentence()}
                      >
                        <RotateCcw />
                        استمع مجدداً
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
        <footer className="prd-footer">زيد · نتعلم خطوة بخطوة</footer>
      </div>
    </main>
  );
}
