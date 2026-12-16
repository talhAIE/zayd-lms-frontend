export const publicReadingBase =
  (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "") +
  "/api/v1/public-reading";
export interface DemoView {
  id: string;
  revision: number;
  phase: "reading" | "quiz" | "details" | "completed";
  title: string;
  grade: number;
  index: number;
  sentenceCount: number;
  questionCount: number;
  listened: boolean;
  sentence: {
    id: string;
    text: string;
    imageKey: string;
    audioKey: string;
    wordCues?: {
      offset: number;
      length: number;
      startMs: number;
      endMs: number;
    }[];
  } | null;
  question: {
    id: string;
    prompt: string;
    imageKey: string;
    options: { id: string; text: string }[];
  } | null;
  reportId: string | null;
  notice: string | null;
  token?: string;
}
export interface ReadingLesson {
  id: string;
  title: string;
  grade: number;
  sentenceCount: number;
  questionCount: number;
}
export interface Report {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
  lesson: string;
  grade: number;
  sentenceCount: number;
  recordingCount: number;
  firstPassPercent: number;
  recordingSeconds: number;
  accuracy: number | null;
  fluency: number | null;
  pronunciation: number | null;
  quizCorrect: number;
  quizTotal: number;
  quizPercent: number;
  proficiency: string;
  questions: {
    prompt: string;
    selected: string;
    correctAnswer: string;
    correct: boolean;
  }[];
}
export interface Pending {
  sessionId: string;
  requestId: string;
  revision: number;
  action: "listen" | "record" | "answer" | "finish";
  value?: string;
  name?: string;
  phone?: string;
  format?: string;
  audio?: Blob;
}
export async function request<T>(
  path: string,
  token?: string,
  body?: unknown,
  binary = false,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(publicReadingBase + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body instanceof FormData || body === undefined
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
    signal:
      signal ?? AbortSignal.timeout(body instanceof FormData ? 180000 : 30000),
    referrerPolicy: "no-referrer",
  }).catch(() => {
    throw new Error("تعذر الاتصال. تحقق من الإنترنت ثم أعد المحاولة.");
  });
  if (!response.ok) {
    const e = new Error(
      response.status === 401
        ? "انتهت الجلسة. ابدأ تجربة جديدة."
        : response.status === 409
          ? "تغيّرت الجلسة. حدّث التقدم ثم حاول مجدداً."
          : response.status === 429
            ? "انتظر قليلاً ثم حاول مجدداً."
            : "تعذر إكمال الطلب. احتفظ بالصفحة وأعد المحاولة.",
    ) as Error & { status: number };
    e.status = response.status;
    throw e;
  }
  return (binary ? response.blob() : response.json()) as Promise<T>;
}
/** Isolated recovery store; no tokens or normal LMS records are stored here. */
export async function pendingStore(
  action: "get" | "put" | "delete",
  id: string,
  value?: Pending,
): Promise<Pending | undefined> {
  // Byte arrays serialize reliably across IndexedDB implementations, including
  // WebKit ports that reject Blob writes. Older stored Blobs remain readable.
  type StoredPending = Pending & {
    audioBytes?: ArrayBuffer;
    audioType?: string;
  };
  const storedValue: StoredPending | undefined =
    action === "put" && value?.audio
      ? {
          ...value,
          audio: undefined,
          audioBytes: await value.audio.arrayBuffer(),
          audioType: value.audio.type,
        }
      : value;
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("zayd-public-reading", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pending");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(new Error("تعذر فتح تخزين التسجيل."));
    r.onblocked = () =>
      reject(new Error("أغلق علامة التبويب الأخرى ثم حاول مجدداً."));
  });
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
        "pending",
        action === "get" ? "readonly" : "readwrite",
      ),
      store = tx.objectStore("pending");
    const r =
      action === "get"
        ? store.get(id)
        : action === "put"
          ? store.put(storedValue, id)
          : store.delete(id);
    let data: Pending | undefined;
    r.onsuccess = () => {
      const saved =
        action === "get" ? (r.result as StoredPending | undefined) : undefined;
      if (saved?.audioBytes) {
        const { audioBytes, audioType, ...pending } = saved;
        data = {
          ...pending,
          audio: new Blob([audioBytes], {
            type: audioType || "application/octet-stream",
          }),
        };
      } else data = saved;
    };
    tx.oncomplete = () => {
      db.close();
      resolve(data);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(new Error("تعذر حفظ التسجيل على الجهاز."));
    };
  });
}
