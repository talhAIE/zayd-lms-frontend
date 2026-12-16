import { useEffect, useState } from "react";
import { Download, LoaderCircle, RotateCcw, X } from "lucide-react";
import { request, type Report } from "./api";

export function PublicReadingReport({
  report: r,
  onClose,
}: {
  report: Report;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90000);
    let objectUrl = "";
    setUrl("");
    setFailed(false);
    void request<Blob>(
      `/reports/${r.id}/pdf?view=inline`,
      undefined,
      undefined,
      true,
      controller.signal,
    )
      .then((blob) => {
        if (!active || controller.signal.aborted) return;
        if (!blob.type.includes("application/pdf"))
          throw new Error("Invalid PDF");
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        clearTimeout(timer);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [r.id, attempt]);
  const scores = [
    ["دقة القراءة", r.accuracy],
    ["الطلاقة", r.fluency],
    ["النطق", r.pronunciation],
    ["النجاح من المحاولة الأولى", r.firstPassPercent],
  ] as const;
  return (
    <section className="prd-result prd-improved" dir="rtl">
      <div className="prd-report">
        <header className="pri-heading">
          <div>
            <h1>تقرير تقييم القراءة</h1>
            <p>زيد · تجربة القراءة المبسطة · الصف {r.grade}</p>
          </div>
          <img src="/favicons/zayd-logo.png" alt="زيد" />
        </header>
        <div className="pri-person">
          <div>
            <h2>{r.name}</h2>
            <p dir="ltr">{r.phone}</p>
          </div>
          <div>
            <strong>{r.proficiency}</strong>
            <p>{new Date(r.createdAt).toLocaleDateString("ar-SA")}</p>
          </div>
        </div>
        <p className="pri-lesson" dir="ltr">
          {r.lesson}
        </p>
        <div className="pri-stats">
          {[
            [r.sentenceCount, "جمل مكتملة"],
            [r.recordingCount, "محاولات مسجلة"],
            [`${r.quizCorrect} / ${r.quizTotal}`, "إجابات صحيحة في الفهم"],
          ].map(([value, label]) => (
            <div key={label}>
              <b dir="ltr">{value}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <h2 className="pri-section">مؤشرات القراءة</h2>
        <div className="pri-scores">
          {scores.map(([label, value]) => (
            <div key={label}>
              <svg
                viewBox="0 0 100 100"
                role="img"
                aria-label={`${label}: ${value === null ? "غير متاح" : value + "%"}`}
              >
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#e8eef5"
                  strokeWidth="9"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke={
                    !value ? "transparent" : value < 60 ? "#e8a13a" : "#6fae2e"
                  }
                  strokeWidth="9"
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray={`${value ?? 0} 100`}
                  transform="rotate(-90 50 50)"
                />
                <text
                  x="50"
                  y="55"
                  textAnchor="middle"
                  fontSize={value === null ? "12" : "20"}
                  fill="#1c2b3a"
                >
                  {value === null ? "غير متاح" : `${value}%`}
                </text>
              </svg>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <p className="prd-note">
          مؤشرات آلية لهذا النشاط وليست تشخيصاً أو تصنيفاً لغوياً معيارياً.
        </p>
        <h2 className="pri-section">
          نتائج أسئلة الفهم{" "}
          <small>
            {r.quizCorrect} من {r.quizTotal} صحيحة
          </small>
        </h2>
        <div className="pri-questions">
          {r.questions.map((q, i) => (
            <article className="prd-answer" key={i}>
              <strong className={q.correct ? "pri-correct" : "pri-wrong"}>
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
        </div>
        <aside className="pri-next">
          <h2>خطوتك القادمة</h2>
          <p>
            أعد الاستماع إلى الجمل، واقرأ بصوت واضح، وراجع إجابات الفهم.
            الممارسة القصيرة والمتكررة تساعدك على التقدم.
          </p>
          <small>لا نقيس الثقة أو التعبير، ولا نفترض نتائج لم تُسجّل.</small>
        </aside>
      </div>
      <div className="prd-result-actions">
        {url ? (
          <a
            className="prd-primary"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            download={`Zayd-Reading-Report-${r.name.replace(/[\\/:*?"<>|]/g, "").slice(0, 60)}.pdf`}
          >
            <Download />
            تنزيل التقرير PDF
          </a>
        ) : (
          <button
            className="prd-primary"
            disabled={!failed}
            onClick={() => setAttempt((n) => n + 1)}
          >
            {failed ? <RotateCcw /> : <LoaderCircle className="prd-spin" />}
            {failed ? "إعادة تجهيز PDF" : "جارٍ تجهيز PDF…"}
          </button>
        )}
        <button className="prd-secondary" onClick={onClose}>
          <X />
          إغلاق
        </button>
      </div>
      <p role="status" className="prd-note">
        {failed
          ? "تعذر تجهيز الملف. يمكنك إعادة المحاولة، وتقريرك محفوظ ويظهر أعلاه."
          : url
            ? "التقرير جاهز للتنزيل."
            : "تقريرك محفوظ. يجري تجهيز نسخة PDF دون مغادرة الصفحة."}
      </p>
    </section>
  );
}
