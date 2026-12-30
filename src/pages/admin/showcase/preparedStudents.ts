import { readStudents, type StudentResult } from "./readStudents";
import type { Selection, Workbook } from "./reportData";
import { readMathSource, type MathSource } from "./mathSource";

export type StudentWorkbook = {
  workbook: Workbook;
  students: StudentResult[];
  benchmarkRows: [string, string][];
  source?: {
    math?: MathSource;
    progress: boolean;
    notes: string[];
    checks: [string, string][];
    items: string[][];
    placements: [string, string][];
    drills: [string, string][];
  };
};

type SourceProfile = {
  name: string;
  source?: string;
  section?: string;
  grade?: number;
  placement?: string | null;
  place?: string | null;
  need?: string | null;
  notes?: string | null;
  boy?: Record<string, string | number | null>;
  post?: Record<string, string | number | null> | null;
  m?: Record<string, string | number | null>;
  scores?: { label: string; value: string | null; flag?: string | null }[];
  ds?: number[];
  a?: (number | null)[];
  b?: string;
  n?: number;
  s?: number | null;
};

type SourceReport = {
  section?: string;
  students?: SourceProfile[];
  rows?: SourceProfile[];
  domains?: string[];
  items?: { q: number; skill: string; d: number }[];
  idx?: number[][];
  checks?: [string, string][];
  notes?: string[];
  benchmarks?: ([string, string] | { grade: number; rows: [string, string][] })[];
};

const readingSkills: [string, string, string][] = [
  ["pa", "Phonemic awareness", " / 25"], ["ln", "Letter naming", " letters/min"],
  ["lst", "Letter-sound mapping", " / 15"], ["cvc", "CVC decoding", " / 10"],
  ["dig", "Digraphs", " / 10"], ["lc", "Listening comprehension", " / 8"],
];

const preparedHtmlDigests: Record<string, string> = {
  "hamra-english": "aa0930e0a6f76be7bf6a612dbed277959e5ea1ddf7c9ce21c04d4e51edd0e2d6",
  "forqan-english-1": "c91bed6891b649c29fd90b3ef5e376bcb184e1079f0c6842e6657a39226e2bed",
  "forqan-english-2": "c623574c9a78b0e211c0c255e896818e423b75322e3e7f300f6831f53dcabd67",
  "forqan-math-1": "c1db94ab0a9107a4de9afee2410c5255b906b0ac60eb91663c06f6231f3b1ac3",
  "forqan-math-2": "c77690076c1b86544a190e3d967a135fedfdd0adbda8a6295f68875dfc91d1f5",
};

export function preparedHtmlDigest(selection: Selection) {
  const key = selection.school + "-" + selection.subject;
  return preparedHtmlDigests[key + "-" + selection.grade] ?? preparedHtmlDigests[key];
}

async function verifyPreparedHtml(bytes: ArrayBuffer, selection: Selection) {
  const expected = preparedHtmlDigest(selection);
  if (!expected) return "";
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return actual === expected ? new TextDecoder().decode(bytes) : "";
}

export async function openPreparedHtml(file: File, workbook: Workbook) {
  if (file.size > 5 * 1024 * 1024) throw Error("Choose the supplied HTML report.");
  const html = await verifyPreparedHtml(await file.arrayBuffer(), workbook);
  if (!html) throw Error("This HTML file does not match the selected school, grade, and subject.");
  const { source } = parsePreparedHtml(html, workbook, []);
  if (!source) throw Error("The selected HTML report has no assessment data.");
  return source;
}

async function fetchPreparedHtml(workbook: Workbook, signal: AbortSignal) {
  const digest = preparedHtmlDigest(workbook);
  if (!digest) return "";
  const token = localStorage.getItem("accessToken");
  const headers: HeadersInit = token ? { Authorization: "Bearer " + token } : {};
  const apiOrigin = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
  const url = apiOrigin ? apiOrigin + "/api/v1/admin/showcase/reports/" + digest
    : "/api/v1/showcase/source/" + workbook.sha256 + "/report";
  const response = await fetch(url, { headers, signal, cache: "no-store" });
  if (signal.aborted || token !== localStorage.getItem("accessToken")) throw Error("Session changed");
  return response.ok && response.headers.get("content-type")?.includes("text/plain")
    ? verifyPreparedHtml(await response.arrayBuffer(), workbook) : "";
}

export async function loadPreparedSource(workbook: Workbook, signal: AbortSignal) {
  const html = await fetchPreparedHtml(workbook, signal);
  if (signal.aborted) return;
  return html ? parsePreparedHtml(html, workbook, []).source : undefined;
}

function normalize(name: string) {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

function parsePreparedHtml(html: string, workbook: Workbook, students: StudentResult[]): Omit<StudentWorkbook, "workbook"> {
  // Read the embedded payload as data. The supplied report's scripts are never executed.
  const dataset = html.match(/<script[^>]*\bid=["']dataset["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!dataset) return { students, benchmarkRows: [], source: undefined };
  const report: SourceReport = JSON.parse(dataset);
  const math = workbook.subject === "math" ? readMathSource(report, workbook.grade) : undefined;
  const profiles = (report.students ?? report.rows ?? []).filter((profile) =>
    profile.grade === undefined || profile.grade === workbook.grade);
  const benchmarkRows = (report.benchmarks ?? []).flatMap((item) =>
    Array.isArray(item) ? [item] : item.grade === workbook.grade ? item.rows : []);
  const practice = html.match(/const studentPractice\s*=\s*\[([^\]]*)\]/)?.[1]
    .match(/'([^']+)'/g)?.map((item) => item.slice(1, -1)) ?? [];
  const coaches = Object.fromEntries(Array.from(
    (html.match(/const COACH\s*=\s*\{([\s\S]*?)\};/)?.[1] ?? "").matchAll(
      /(?:'([^']+)'|(\w+))\s*:\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g,
    ), ([, quotedKey, key, activity, followup]) => [
      quotedKey ?? key, [activity.replace(/\\'/g, "'"), followup.replace(/\\'/g, "'")],
    ],
  ));
  const measures = Array.from(
    (html.match(/const MEAS\s*=\s*\[([\s\S]*?)\];/)?.[1] ?? "").matchAll(
      /key:'(\w+)'\s*,\s*name:'([^']+)'\s*,\s*max:(\d+)/g,
    ), ([, key, name, max]) => ({ key, name, max: Number(max) }),
  );
  const sourceBands: Record<string, string> = {
    on: "On Level", dev: "Developing", found: "Foundation", abs: "Not yet assessed",
  };
  const sourceStudents: StudentResult[] = profiles.filter((profile) => !profile.source || profile.source === workbook.name).map((profile, index) => {
    const scores = profile.boy ?? profile.m;
    const detailRows: [string, string][] = measures.flatMap(({ key, name }) => {
      const value = scores?.[key];
      return value == null ? [] : [[name.replace(/&middot;/g, "·"), String(value)]];
    });
    return {
      id: String(index + 1), label: profile.name, section: profile.section ?? report.section ?? "A",
      placement: String(profile.boy?.place ?? profile.place ?? profile.placement ??
        (profile.b ? sourceBands[profile.b] : undefined) ?? "Not recorded"),
      metrics: [], details: detailRows, need: profile.need ?? "", notes: profile.notes ?? "", support: [],
    };
  });
  const placements = new Map<string, number>();
  for (const profile of profiles) {
    const band = String(profile.post?.place ?? profile.place ?? profile.placement ??
      (profile.b ? sourceBands[profile.b] : undefined) ?? "Not recorded");
    placements.set(band, (placements.get(band) ?? 0) + 1);
  }
  const drills: [string, string][] = Array.from(
    (html.match(/const drills\s*=\s*\[([\s\S]*?)\];/)?.[1] ?? "").matchAll(
      /title:'([^']+)'[\s\S]*?\bteach:'([^']+)'(?:\s*,\s*check:'([^']+)')?/g,
    ), ([, title, teaching, check]) => [title, [teaching, check].filter(Boolean).join("\n")],
  );

  return {
    benchmarkRows,
    source: {
      math,
      progress: /const VIEWS\s*=\s*\[[^\]]*['"]progress['"]/.test(html),
      notes: report.notes ?? [],
      checks: report.checks ?? [],
      placements: [...placements].map(([band, count]): [string, string] => [band, String(count)]),
      drills: math ? math.drills.map(({ title, teach, check }) => [title, teach + "\n" + check]) : drills,
      items: math ? math.items.map((item) => [String(item.q), item.skill, math.domains[item.domain],
        String(item.correct), String(math.students.filter((student) => student.band !== "abs").length)]) : (report.items ?? []).map((item, index) => {
        const assessed = profiles.filter((profile) => profile.b !== "abs" && typeof profile.a?.[index] === "number");
        const correct = assessed.filter((profile) => profile.a?.[index] === 1).length;
        return [String(item.q), item.skill, report.domains?.[item.d] ?? "", String(correct), String(assessed.length)];
      }),
    },
    students: (students.length ? students : sourceStudents).map((student) => {
      const matches = profiles.filter((profile) => normalize(profile.name) === normalize(student.label));
      const profile = matches.length === 1 ? matches[0] : matches.find((item) =>
        item.section && normalize(item.section) === normalize(student.section));
      if (!profile) return student;
      const followUp = profile.post;
      const progress = followUp && profile.boy ? [
        ...readingSkills.flatMap(([key, label, unit]) => {
          const before = profile.boy?.[key];
          const after = followUp[key];
          return before == null && after == null ? [] : [[label, before == null ? "Not recorded" : String(before) + unit,
            after == null ? "Not recorded" : String(after) + unit]];
        }),
        ["Placement", String(profile.boy.place ?? "Not recorded"), String(followUp.place ?? "Not recorded")],
      ] : undefined;
      const notes = [student.notes, profile.notes].filter((note, index, all) => note && all.indexOf(note) === index).join("\n");
      let details = student.details;
      const need = profile.need || student.need;
      const support: [string, string][] = [];
      if (Object.keys(coaches).length) {
        const scores = profile.post ?? profile.m;
        const weakest = measures
          .flatMap((measure) => typeof scores?.[measure.key] === "number"
            ? [{ ...measure, share: Number(scores[measure.key]) / measure.max }] : [])
          .sort((a, b) => a.share - b.share)[0];
        const key = weakest?.key ?? (workbook.school === "forqan" ? workbook.grade === 1 ? "pa" : "comp" :
          Object.keys(coaches).find((area) => need.toLowerCase().includes(area.toLowerCase())));
        if (key && coaches[key]) {
          if (weakest) support.push(["Suggested focus", weakest.name.replace(/&middot;/g, "·")]);
          support.push(["Practice", coaches[key][0]], ["Follow-up check", coaches[key][1]]);
        }
      }
      if (profile.scores) {
        details = profile.scores.flatMap(({ label, value, flag }) => value === null ? [] :
          [[label, flag ? value + " (" + flag + ")" : value]]);
      }
      if (followUp) {
        details = [...details, ...readingSkills.flatMap(([key, label, unit]): [string, string][] =>
          followUp[key] == null ? [] : [[label + " (follow-up)", String(followUp[key]) + unit]])];
      }
      if (profile.ds && report.domains && report.idx && profile.a?.some((answer) => answer !== null)) {
        const scores = profile.ds;
        const ranked = report.idx.map((questions, index) => ({ index, share: scores[index] / questions.length }));
        const lowest = ranked.reduce((weakest, item) => item.share < weakest.share ? item : weakest, ranked[0]);
        if (lowest && lowest.share < 1 && practice[lowest.index]) {
          support.push(["Practice", math?.practice[lowest.index] ?? practice[lowest.index]]);
        }
        if (report.items && profile.a) {
          const answers = profile.a;
          const missed = report.items.filter((_, index) => answers[index] === 0);
          if (missed.length) details = [...details, ...missed.map(({ q, skill }): [string, string] =>
            ["Question " + q + " to revisit", math?.items.find((item) => item.q === q)?.skill ?? skill])];
        }
      }
      return { ...student, section: profile.section || report.section || student.section, need, notes, details, support, progress };
    }),
  };
}

export async function loadStudentWorkbook(workbook: Workbook, signal: AbortSignal, file?: ArrayBuffer): Promise<StudentWorkbook> {
  const token = localStorage.getItem("accessToken");
  const headers: HeadersInit = token ? { Authorization: "Bearer " + token } : {};
  const base = "/api/v1/showcase/source/" + workbook.sha256;
  const [bytes, html] = await Promise.all([
    file ? Promise.resolve(file) : fetch(base + "/workbook", { headers, signal, cache: "no-store" }).then((response) => {
      if (!response.ok || !response.headers.get("content-type")?.includes("spreadsheet")) throw Error("Workbook unavailable");
      return response.arrayBuffer();
    }).catch(() => undefined),
    fetchPreparedHtml(workbook, signal).catch(() => ""),
  ]);
  if (signal.aborted || token !== localStorage.getItem("accessToken")) throw Error("Session changed");
  if (!bytes) {
    if (!html) throw Error("Prepared report unavailable");
    return { workbook, ...parsePreparedHtml(html, workbook, []) };
  }
  const source = await readStudents(bytes, workbook);
  if (!html) return { workbook, ...source };
  const prepared = parsePreparedHtml(html, workbook, source.students);
  return { workbook, students: prepared.students, source: prepared.source,
    benchmarkRows: prepared.benchmarkRows.length ? prepared.benchmarkRows : source.benchmarkRows };
}
