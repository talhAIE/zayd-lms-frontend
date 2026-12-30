import data from "./prepared-data.json";

export const schools = [
  { id: "forqan", name: "Al-Forqan Private School", short: "Al-Forqan" },
  { id: "hamra", name: "Al-Hamra School", short: "Al-Hamra" },
  { id: "fayhaa", name: "Fayhaa", short: "Fayhaa" },
  { id: "khalidiya", name: "Khalidiya 2", short: "Khalidiya 2" },
] as const;

export type Selection = { school: string; grade: number; subject: string };
export type Metric = { label: string; max: number | null; n: number; sum: number };
export type Workbook = Selection & {
  name: string;
  sha256: string;
  bands: number[];
  metrics: Metric[];
  alternateBenchmarks?: boolean;
};

export const workbooks: Workbook[] = data;
export const bandLabels = ["On level or beyond", "Approaching", "Intervention", "No placement"];
export const bandColors = ["#065ff0", "#22a8a0", "#df913d", "#dce5f1"];
export const defaultSelection = { school: "forqan", grade: 1, subject: "english" };
export const subjectName = (subject: string) => subject === "math" ? "Math" : "English Reading";
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function parseSelection(params: URLSearchParams): Selection {
  const school = params.get("school");
  const subject = params.get("subject");
  const grade = Number(params.get("grade"));
  return {
    school: schools.find((item) => item.id === school)?.id ?? defaultSelection.school,
    grade: [1, 2, 3].includes(grade) ? grade : defaultSelection.grade,
    subject: subject === "math" ? "math" : defaultSelection.subject,
  };
}

export function reportUrl(selection: Selection, view: "upload" | "school" | "comparison" | "student" = "upload", student?: { workbook: string; id: string }) {
  const params = new URLSearchParams({
    school: selection.school, grade: String(selection.grade), subject: selection.subject,
  });
  if (student) {
    params.set("workbook", student.workbook);
    params.set("learner", student.id);
  }
  const segment = { upload: "", school: "/results", comparison: "/comparison", student: "/student" }[view];
  return "/admin/reports" + segment + "?" + params;
}

export function filesFor({ school, grade, subject }: Selection) {
  return workbooks.filter((file) => file.school === school && file.grade === grade && file.subject === subject);
}

export function buildReport(selection: Selection) {
  const comparison = schools.map((school) => {
    const files = filesFor({ ...selection, school: school.id });
    const bands = bandLabels.map((_, index) => sum(files.map((file) => file.bands[index])));
    return { ...school, files, bands, total: sum(bands), placed: sum(bands.slice(0, 3)) };
  });
  const selected = comparison.find((school) => school.id === selection.school) ?? comparison[0];
  const combined = new Map<string, Metric>();
  for (const file of selected.files) {
    for (const metric of file.metrics) {
      const previous = combined.get(metric.label);
      combined.set(metric.label, {
        ...metric, n: metric.n + (previous?.n ?? 0), sum: metric.sum + (previous?.sum ?? 0),
      });
    }
  }
  return { selection, comparison, selected, metrics: [...combined.values()] };
}

export type Report = ReturnType<typeof buildReport>;

export const comparisonNote = "Bars include all learners in the supplied workbooks. The on-level percentage uses learners with a recorded placement. Coverage varies by school.";

export function average(metric: Metric) {
  const value = (metric.sum / metric.n).toFixed(1);
  if (metric.max !== null) return value + " / " + metric.max;
  return value + (metric.label === "Letter naming" ? " letters/min" : " words/min");
}

const benchmarks: Record<string, [string, string][]> = {
  "english-1": [
    ["Phonemic awareness", "20–25 / 25 secure, 15–19 developing, 0–14 foundation."],
    ["Letter naming", "At least 40 correct letters per minute meets the fall benchmark."],
    ["Listening comprehension", "7–8 / 8 meets the workbook criterion."],
  ],
  "english-2": [
    ["Sight words", "At least 40 correct words per minute."],
    ["Oral reading fluency", "At least 30 correct words per minute and 75% accuracy."],
    ["Reading comprehension", "7–8 / 8 meets the criterion, 5–6 is approaching, and 0–4 calls for support."],
  ],
  "english-3": [
    ["Reading progress", "Use the recorded fluency and accuracy status from the workbook."],
    ["Phonics", "Check advanced consonants, vowel teams, and two-syllable decoding separately."],
  ],
  "math-1": [
    ["On level", "10–12 correct out of 12."],
    ["Approaching", "7–9 correct out of 12."],
    ["Intervention", "0–6 correct out of 12."],
  ],
  "math-2": [
    ["On level", "17–20 correct out of 20."],
    ["Approaching", "12–16 correct out of 20."],
    ["Intervention", "0–11 correct out of 20."],
  ],
};

export function benchmarkHighlights({ subject, grade }: Selection) {
  return benchmarks[subject + "-" + grade] ?? [];
}

export function reportNotes({ school, grade, subject }: Selection) {
  if (school === "forqan" && subject === "math") {
    return grade === 1
      ? "The prepared Math report recommends starting with shape properties. Its measurement result comes from one question. The workbook uses proposed placement cutoffs."
      : "The prepared Math report recommends comparing data and practising equations. Its results are provisional because the report’s answer key was reconstructed. The workbook uses proposed placement cutoffs.";
  }
  if (school === "forqan" && subject === "english") {
    return grade === 1
      ? "The prepared Grade 1A report also describes a follow-up with 10 retested learners. This comparison uses the beginning-of-year workbook."
      : "The prepared Grade 2A report calls for a follow-up retest and flags discrepancies between some workbook formulas and benchmark rules. The figures here use recorded placements.";
  }
  if (school === "hamra" && subject === "english") {
    return "Al-Hamra’s prepared support plan groups learners by placement. It uses grade-specific measures and flags mixed percentage scales in some Grade 2 phonics results.";
  }
  if (school === "khalidiya" && grade === 2 && subject === "english") {
    return "The Ariel workbook uses an alternate scoring reference. Its learners are included in coverage, and its skill results are excluded from the Grade 2 averages.";
  }
  return "";
}
