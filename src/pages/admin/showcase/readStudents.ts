import JSZip from "jszip";
import { type Metric, type Workbook } from "./reportData";

export type StudentResult = {
  id: string;
  label: string;
  section: string;
  placement: string | null;
  metrics: Metric[];
  details: [string, string][];
  need: string;
  notes: string;
  support: [string, string][];
  progress?: string[][];
};

const measures: Record<string, [string, string, number | null][]> = {
  "english-1": [["J", "Phonemic awareness", 25], ["L", "Letter naming", null], ["Q", "Letter sounds", 15], ["S", "CVC decoding", 10], ["U", "Consonant digraphs", 10], ["V", "Listening comprehension", 8]],
  "english-2": [["E", "Sight words", null], ["G", "Oral reading fluency", null], ["O", "Reading comprehension", 8]],
  "english-3": [["E", "Sight words", null], ["G", "Oral reading fluency", null], ["J", "Advanced consonants", 10], ["M", "Vowel teams", 30], ["P", "Two-syllable words", 10], ["T", "Reading comprehension", 8]],
  "math-1": [["Q", "Total score", 12], ["S", "Number sense & counting", 3], ["T", "Addition & subtraction", 5], ["U", "Geometry", 3], ["V", "Measurement", 1]],
  "math-2": [["Y", "Total score", 20], ["AA", "Number sense & place value", 5], ["AB", "Addition & subtraction", 9], ["AC", "Geometry", 2], ["AD", "Measurement & data", 4]],
};

function elements(node: Document | Element, name: string) {
  return Array.from(node.getElementsByTagNameNS("*", name));
}

function textRuns(node: Element) {
  return elements(node, "t").map((text) => text.textContent ?? "").join("");
}

// Callers keep parsed results in the active Reports tab.
export async function readStudents(bytes: ArrayBuffer, workbook: Workbook) {
  const zip = await JSZip.loadAsync(bytes);
  async function xml(path: string) {
    const entry = zip.file(path);
    if (!entry) throw Error("Missing " + path);
    const doc = new DOMParser().parseFromString(await entry.async("string"), "application/xml");
    if (elements(doc, "parsererror").length) throw Error("Invalid workbook XML");
    return doc;
  }
  const sheets = elements(await xml("xl/workbook.xml"), "sheet");
  const links = elements(await xml("xl/_rels/workbook.xml.rels"), "Relationship");
  const strings = zip.file("xl/sharedStrings.xml")
    ? elements(await xml("xl/sharedStrings.xml"), "si").map(textRuns)
    : [];
  async function sheetRows(sheet: Element) {
    const relationship = sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const target = links.find((link) => link.getAttribute("Id") === relationship)?.getAttribute("Target");
    if (!target) throw Error("Missing sheet");
    const sheetPath = target.startsWith("/") ? target.slice(1) : "xl/" + target;
    return elements(await xml(sheetPath), "row").map((row) => new Map(
      elements(row, "c").map((cell) => {
        const column = (cell.getAttribute("r") ?? "").replace(/[0-9]+/g, "");
        const value = elements(cell, "v")[0]?.textContent ?? "";
        const type = cell.getAttribute("t");
        const text = type === "s" ? strings[Number(value)] : type === "inlineStr" ? textRuns(cell) : value;
        return [column, (text ?? "").trim()];
      }),
    ));
  }
  if (!sheets[0]) throw Error("Missing score sheet");
  const [header, ...rows] = await sheetRows(sheets[0]);
  const benchmarkSheet = sheets.find((sheet) => /^benchmarks?$/i.test(sheet.getAttribute("name") ?? ""));
  const benchmarkRows = benchmarkSheet ? (await sheetRows(benchmarkSheet)).flatMap((row): [string, string][] => {
    const label = row.get("A");
    const detail = workbook.grade === 3 && workbook.subject === "english" ? row.get("D") || row.get("B") : row.get("B");
    if (!label || !detail || /^(question|measure|area|q\d+)$/i.test(label)) return [];
    return [[label, detail]];
  }) : [];
  const nameColumn = [...header].find(([, label]) => label.toLowerCase() === "student name")?.[0];
  const placementColumn = [...header].find(([, label]) => label.toLowerCase() === "placement decision")?.[0];
  if (!nameColumn || !placementColumn) throw Error("Score sheet headers unavailable");
  const needColumn = [...header].find(([, label]) => /primary instructional need/i.test(label))?.[0] ?? "";
  const notesColumn = [...header].find(([, label]) => /teacher (notes|evidence)/i.test(label))?.[0] ?? "";
  const spec = workbook.alternateBenchmarks ? [] : measures[workbook.subject + "-" + workbook.grade] ?? [];
  const detailColumns = [...header].filter(([column, label]) =>
    !["A", "B", "C", "D"].includes(column) && column !== placementColumn && !/need|teacher/i.test(label));
  const clean = (label: string) => label.replace(/\s+/g, " ").trim();
  const students: StudentResult[] = rows.filter((row) => row.get(nameColumn)).map((row, index) => ({
    id: String(index + 1),
    label: row.get(nameColumn) ?? "",
    section: row.get("C") || workbook.name.replace(/\.xlsx$/i, ""),
    placement: row.get(placementColumn) || null,
    need: row.get(needColumn) || "",
    notes: row.get(notesColumn) || "",
    support: [],
    details: detailColumns.flatMap(([column, label]) => {
      const value = row.get(column);
      if (!value) return [];
      const percent = (/%|accuracy/i.test(label)) && /^0?\.\d+$/.test(value);
      return [[clean(label), percent ? (Number(value) * 100).toFixed(1).replace(/\.0$/, "") + "%" : value] as [string, string]];
    }),
    metrics: spec.flatMap(([column, label, max]) => {
      const raw = row.get(column);
      const score = Number(raw);
      return raw && Number.isFinite(score) && score >= 0 && (max === null || score <= max)
        ? [{ label, max, sum: score, n: 1 }]
        : [];
    }),
  }));
  return { students, benchmarkRows };
}
