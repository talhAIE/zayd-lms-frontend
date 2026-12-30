import { useEffect, useState } from "react";
import { ArrowLeft, Download, FileSpreadsheet } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import logo from "@/assets/zayd-logo.png";
import { ReportSections, type ReportSection } from "./ReportSections";
import { MathReport } from "./MathReport";
import { ReportFilters } from "./ReportFilters";
import { loadPreparedSource, loadStudentWorkbook, openPreparedHtml, preparedHtmlDigest, type StudentWorkbook } from "./preparedStudents";
import type { DetailBlock } from "./detailPdf";
import {
  average, bandColors, bandLabels, benchmarkHighlights, buildReport, reportNotes, reportUrl, subjectName, sum,
  type Selection,
} from "./reportData";

type StudentKey = { workbook: string; id: string };
type Props = {
  selection: Selection;
  uploaded: Record<string, StudentWorkbook>;
  matchedWorkbook?: string;
  studentMode: boolean;
  student?: StudentKey;
};

function placementBand(placement: string | null) {
  if (!placement || /incomplete|review|absent|not assessed/i.test(placement)) return 3;
  if (/on level/i.test(placement)) return 0;
  if (/approach|develop/i.test(placement)) return 1;
  if (/intervention|foundation/i.test(placement)) return 2;
  return 3;
}

function ReportRows({ rows }: { rows: string[][] }) {
  return <dl className="showcase-benchmarks">{rows.map(([label, value], index) =>
    <div key={index}><dt>{label}</dt><dd dir="auto">{value}</dd></div>
  )}</dl>;
}

function ReportTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return <div className="showcase-table-scroll"><table className="showcase-table">
    <thead><tr>{headers.map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index}>{row.map((value, column) =>
      <td key={column} dir="auto">{value}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function IndividualReports({ selection, uploaded, matchedWorkbook, studentMode, student }: Props) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const report = buildReport(selection);
  const school = report.selected;
  const [loaded, setLoaded] = useState<Record<string, StudentWorkbook>>({});
  const [pending, setPending] = useState(true);
  const [classFilter, setClassFilter] = useState("");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [openedTemplate, setOpenedTemplate] = useState<StudentWorkbook["source"]>();
  const [storedTemplate, setStoredTemplate] = useState<StudentWorkbook["source"]>();
  const [checkingTemplate, setCheckingTemplate] = useState(true);
  const [openingTemplate, setOpeningTemplate] = useState(false);
  const [templateError, setTemplateError] = useState("");
  const schoolUrl = reportUrl(selection, "school");
  const cohort = "Grade " + selection.grade + " · " + subjectName(selection.subject);
  const { school: schoolId, grade, subject } = selection;
  const requestedWorkbook = studentMode ? student?.workbook : undefined;

  const templateWorkbook = school.files[0];
  const workbookSource = school.files.map((file) => (uploaded[file.sha256] ?? loaded[file.sha256])?.source).find(Boolean);
  useEffect(() => {
    const controller = new AbortController();
    if (studentMode || workbookSource || !templateWorkbook || !preparedHtmlDigest(templateWorkbook)) {
      setCheckingTemplate(false);
      return;
    }
    setCheckingTemplate(true);
    void loadPreparedSource(templateWorkbook, controller.signal).then((source) => {
      if (!controller.signal.aborted) setStoredTemplate(source);
    }).catch(() => {}).finally(() => {
      if (!controller.signal.aborted) setCheckingTemplate(false);
    });
    return () => controller.abort();
  }, [studentMode, templateWorkbook, workbookSource]);

  useEffect(() => {
    const controller = new AbortController();
    const { selected } = buildReport({ school: schoolId, grade, subject });
    const files = requestedWorkbook ? selected.files.filter((file) => file.sha256 === requestedWorkbook) : selected.files;
    const missing = files.filter((file) => !uploaded[file.sha256]);
    setPending(missing.length > 0);
    void Promise.allSettled(missing.map((file) => loadStudentWorkbook(file, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;
      const sources = results.flatMap((result) => result.status === "fulfilled" ? [[result.value.workbook.sha256, result.value]] : []);
      setLoaded((current) => ({ ...current, ...Object.fromEntries(sources) }));
      setPending(false);
    });
    return () => controller.abort();
  }, [requestedWorkbook, uploaded, schoolId, grade, subject]);

  const workbooks = school.files.flatMap((file) => {
    const source = uploaded[file.sha256] ?? loaded[file.sha256];
    return source ? [source] : [];
  });
  const learners = workbooks.flatMap((source) => source.students.map((learner) => ({
    learner, source, key: source.workbook.sha256 + "/" + learner.id,
  })));
  const active = student ? learners.find(({ key }) => key === student.workbook + "/" + student.id) : undefined;
  const classes = [...new Set(learners.map(({ learner }) => learner.section))].sort();
  const inClass = classFilter ? learners.filter(({ learner }) => learner.section === classFilter) : learners;
  const filtered = inClass.filter(({ learner }) => learner.label.toLowerCase().includes(search.trim().toLowerCase()));
  const bandCounts = classFilter ? bandLabels.map((_, i) =>
    inClass.filter(({ learner }) => placementBand(learner.placement) === i).length) : school.bands;
  const sourceBenchmarks = (active ? [active.source] : workbooks).flatMap((source) => source.benchmarkRows);
  const benchmarks = sourceBenchmarks.length ? [...new Map(sourceBenchmarks).entries()]
    : school.total ? benchmarkHighlights(selection) : [];
  const notes = school.total ? reportNotes(selection) : "";
  const learnerRows = (active?.learner.details.length ? active.learner.details : active?.learner.metrics.map((metric) => [metric.label, average(metric)])) ?? [];
  const schoolSummary = bandLabels.map((label, i) => [label, String(bandCounts[i])]);
  const needCounts = new Map<string, { label: string; count: number }>();
  for (const { learner } of inClass) {
    const label = learner.need.split("\n")[0].trim();
    if (!label || label.length > 160 || /^(none|n\/a|not recorded)[. ]*$/i.test(label)) continue;
    const key = label.toLowerCase();
    needCounts.set(key, { label, count: (needCounts.get(key)?.count ?? 0) + 1 });
  }
  const focusRows = [...needCounts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 5).map(({ label, count }) => [label, count + (count === 1 ? " learner" : " learners")]);

  const source = openedTemplate ?? workbookSource ?? storedTemplate;
  const expectsTemplate = !studentMode && Boolean(preparedHtmlDigest(selection)) && school.files.length > 0;

  async function openTemplate(file?: File) {
    if (!file || openingTemplate || !school.files[0]) return;
    setOpeningTemplate(true);
    setTemplateError("");
    try {
      setOpenedTemplate(await openPreparedHtml(file, school.files[0]));
    } catch (error) {
      setTemplateError(error instanceof Error ? error.message : "The prepared HTML report could not be opened.");
    } finally {
      setOpeningTemplate(false);
    }
  }
  const classRows = classes.map((name) => {
    const members = learners.filter(({ learner }) => learner.section === name);
    const counts = bandLabels.map((_, i) => members.filter(({ learner }) => placementBand(learner.placement) === i).length);
    return [name, String(members.length), ...counts.map(String)];
  });
  const classHeaders = ["Class", "Learners", ...bandLabels];
  const visibleClassRows = classFilter ? classRows.filter(([name]) => name === classFilter) : classRows;
  const workbookRows = workbooks.flatMap(({ workbook, students }) => {
    const group = classFilter ? students.filter((learner) => learner.section === classFilter) : students;
    if (!group.length) return [];
    return [[workbook.name, String(group.length), ...bandLabels.map((_, index) =>
      String(group.filter(({ placement }) => placementBand(placement) === index).length))]];
  });
  const progressMeasures = ["Phonemic awareness", "Letter naming", "Letter-sound mapping", "CVC decoding", "Digraphs", "Listening comprehension", "Placement"];
  const schoolProgressHeaders = ["Student", "Phonemic /25", "Letters/min", "Sounds /15", "CVC /10", "Digraphs /10", "Listening /8", "Placement"];
  const progressRows = inClass.flatMap(({ learner }) => learner.progress?.length ? [[learner.label,
    ...progressMeasures.map((measure) => {
      const row = learner.progress?.find(([label]) => label === measure);
      if (!row) return "—";
      const compact = (value: string) => value.replace(/ \/ \d+$| letters\/min$/, "");
      return compact(row[1]) + " → " + compact(row[2]);
    }),
  ]] : []);
  const progressHeaders = ["Measure", "Beginning of year", "Follow-up"];
  const itemHeaders = ["Item", "Skill", "Domain", "Correct", "Recorded"];
  const placementRows = active ? [
    ["Placement", active.learner.placement || "Not recorded"],
    ["Priority", active.learner.need || "No support priority was recorded."],
    ...active.learner.support,
    ...(active.learner.notes ? [["Teacher notes", active.learner.notes]] : []),
  ] : [];
  const schoolSkills = report.metrics.map((metric) => [metric.label, average(metric) + " · " + metric.n + " recorded"]);

  function changeSection(tab: string) {
    const next = new URLSearchParams(params);
    next.set("section", tab);
    setParams(next, { replace: true, state: matchedWorkbook ? { matchedWorkbook } : undefined });
  }

  async function download() {
    if (studentMode && !active) return;
    setExporting(true);
    setExportError("");
    try {
      const blocks: DetailBlock[] = [];
      if (active) {
        blocks.push({ title: "Placement and support", rows: placementRows });
        if (learnerRows.length) blocks.push({ title: "Assessment results", headers: ["Measure", "Recorded result"], rows: learnerRows });
        if (active.learner.progress?.length) blocks.push({ title: "Assessment progress", headers: progressHeaders, rows: active.learner.progress });
      } else {
        blocks.push({ title: "Placement summary", headers: ["Placement", "Learners"], rows: schoolSummary });
        if (!classFilter && source?.placements.length) blocks.push({
          title: "Prepared HTML placements", headers: ["Reported placement", "Learners"], rows: source.placements,
        });
        const reportedClasses = classFilter ? classRows.filter(([name]) => name === classFilter) : classRows;
        if (reportedClasses.length) blocks.push({ title: "Class results", headers: classHeaders, rows: reportedClasses });
        if (!classFilter && schoolSkills.length) blocks.push({ title: "School skill averages", rows: schoolSkills });
        if (source?.items.length && !classFilter) blocks.push({ title: "Prepared item results", headers: itemHeaders, rows: source.items });
        if (progressRows.length) blocks.push({ title: "Assessment progress · Beginning of year → Follow-up", headers: schoolProgressHeaders, rows: progressRows });
        if (notes || focusRows.length || source?.drills.length) blocks.push({ title: "School support plan", rows: [
          ...(notes ? [["Assessment note", notes]] : []), ...focusRows, ...(source?.drills ?? []),
        ] });
        if (inClass.length) blocks.push({ title: "Student roster", headers: ["Student", "Class", "Placement"], rows: inClass.map(({ learner }) => [learner.label, learner.section, learner.placement || "Not recorded"]) });
      }
      if (benchmarks.length) blocks.push({ title: "Scoring reference", rows: benchmarks });
      if (source?.checks.length) blocks.push({ title: "Source scoring checks", rows: source.checks });
      const { saveDetailPdf } = await import("./detailPdf");
      await saveDetailPdf({
        kind: active ? "Student report" : "School report",
        title: active?.learner.label ?? school.name,
        subtitle: (active ? school.name + " · " + active.learner.section + " · " : classFilter ? classFilter + " · " : "") + cohort,
        filename: "zayd-" + (active ? "student-" + active.learner.id : "school") + "-" + school.id + "-grade-" + selection.grade + "-" + selection.subject,
        blocks,
      });
    } catch (error) {
      if (import.meta.env.DEV) console.warn("Showcase PDF export failed:", error instanceof Error ? error.message : "Unknown error");
      setExportError("The PDF could not be created. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  const scoring = <section className="showcase-card"><h2>Scoring reference</h2>
    {benchmarks.length ? <ReportRows rows={benchmarks} /> : <p>No scoring reference was supplied for this selection.</p>}
    {!!source?.checks.length && <><h3>Scoring checks from the prepared report</h3><ReportRows rows={source.checks} /></>}
    {!!source?.notes.length && <ul className="showcase-source-notes">{source.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>}
  </section>;
  const roster = <section className="showcase-card">
    <h2>Student reports</h2>
    {pending && <p role="status" className="showcase-muted">Loading prepared student reports…</p>}
    {learners.length > 0 ? <>
      {workbooks.length < school.files.length && !pending && <p className="showcase-muted">The roster covers the available workbooks.</p>}
      <div className="showcase-roster-filters">
        <label>Find a student <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      </div>
      {filtered.length ? <div className="showcase-table-scroll"><table className="showcase-table">
        <thead><tr><th scope="col">Student</th><th scope="col">Class</th><th scope="col">Placement</th></tr></thead>
        <tbody>{filtered.map(({ learner, source: entry, key }) => <tr key={key}><th scope="row">
          <Link className="showcase-report-link" to={reportUrl(selection, "student", { workbook: entry.workbook.sha256, id: learner.id })}>{learner.label}</Link>
        </th><td>{learner.section}</td><td>{learner.placement || "Not recorded"}</td></tr>)}</tbody>
      </table></div> : <p>No students match these filters.</p>}
    </> : !pending && <p className="showcase-muted">Upload a matching workbook to open individual student reports.</p>}
  </section>;

  const schoolTabs: ReportSection[] = [
    { id: "overview", label: "Overview", content: <><section className="showcase-card">
      <h2>Placement summary</h2>
      {school.total > 0 ? <>
        <div className="showcase-placement-stats">{bandLabels.map((label, i) =>
          <div key={label}><i style={{ background: bandColors[i] }} /><strong>{bandCounts[i]}</strong><span>{label}</span></div>)}</div>
        <div className="showcase-bar" aria-label="Placement distribution">{bandCounts.map((value, i) =>
          <span key={bandLabels[i]} style={{ width: (sum(bandCounts) ? value / sum(bandCounts) * 100 : 0) + "%", background: bandColors[i] }} />)}</div>
        <p className="showcase-caption showcase-muted">{sum(bandCounts)} learners in the selected cohort.</p>
      </> : <p>No workbooks were supplied for this school, grade, and subject.</p>}
    </section>
    {!classFilter && !!source?.placements.length && <section className="showcase-card">
      <h2>Placements in the prepared HTML</h2>
      <ReportTable headers={["Reported placement", "Learners"]} rows={source.placements} />
      <p className="showcase-caption showcase-muted">This uses the HTML report’s roster and the follow-up placement where the source provides one.</p>
    </section>}</> },
    { id: "classes", label: "Class Results", content: <section className="showcase-card"><h2>Class results</h2>
      {visibleClassRows.length ? school.id === "khalidiya" ?
        <div className="showcase-comparison">{visibleClassRows.map(([name, size, ...counts]) => (
          <div key={name} className="showcase-school">
            <div className="showcase-school-name"><strong>{name}</strong><span>{size} learners</span></div>
            <div className="showcase-bar" aria-hidden="true">{counts.map((count, index) =>
              <span key={bandLabels[index]} style={{ width: Number(count) / Number(size) * 100 + "%", background: bandColors[index] }} />)}</div>
            <div className="showcase-band-counts">{counts.map((count, index) =>
              <span key={bandLabels[index]} title={bandLabels[index]}><i style={{ background: bandColors[index] }} /><span className="sr-only">{bandLabels[index]}: </span>{count}</span>)}</div>
          </div>
        ))}</div>
        : <ReportTable headers={classHeaders} rows={visibleClassRows} />
        : <p role="status">{pending ? "Loading class results…" : "No class results are available for this selection."}</p>}
      {school.id === "fayhaa" && workbookRows.length > 0 && <>
        <h3 className="showcase-workbook-heading">Workbook groups</h3>
        <ReportTable headers={["Score sheet", ...classHeaders.slice(1)]} rows={workbookRows} />
      </>}
    </section> },
    { id: "skills", label: "Skills & Tasks", content: <>
      <section className="showcase-card"><h2>School skill averages</h2>
        {schoolSkills.length ? <ReportRows rows={schoolSkills} /> : <p>No comparable skill averages were recorded.</p>}
        {classFilter && <p className="showcase-caption showcase-muted">School skill averages cover all supplied classes.</p>}
      </section>
      {!!source?.items.length && <section className="showcase-card"><h2>Question results from the prepared report</h2><ReportTable headers={itemHeaders} rows={source.items} /></section>}
    </> },
    ...(source?.progress || progressRows.length ? [{
      id: "progress", label: "Progress", content: <section className="showcase-card"><h2>Before and after</h2>
        {progressRows.length ? <ReportTable headers={schoolProgressHeaders} rows={progressRows} />
          : <p>No follow-up results were supplied for this cohort.</p>}
      </section>,
    }] : []),
    { id: "students", label: "Student Reports", content: roster },
    { id: "support", label: "Support Plan", content: <section className="showcase-card"><h2>School support plan</h2>
      {notes && <p>{notes}</p>}
      {focusRows.length > 0 && <ReportRows rows={focusRows} />}
      {!!source?.drills.length && <ReportRows rows={source.drills} />}
      {!notes && !focusRows.length && !source?.drills.length && <p>No school-wide support priorities were recorded for this selection.</p>}
    </section> },
    { id: "scoring", label: "Scoring Reference", content: scoring },
  ];

  const studentTabs: ReportSection[] = active ? [
    { id: "assessment", label: "Assessment Results", content: <section className="showcase-card"><h2>Assessment results</h2>
      {learnerRows.length ? <ReportRows rows={learnerRows} /> : <p>No scores were recorded for this learner.</p>}
    </section> },
    ...(active.learner.progress?.length ? [{ id: "progress", label: "Progress", content: <section className="showcase-card"><h2>Assessment progress</h2>
      <ReportTable headers={progressHeaders} rows={active.learner.progress} />
    </section> }] : []),
    { id: "support", label: "Support Plan", content: <section className="showcase-card"><h2>Placement and support</h2><ReportRows rows={placementRows} /></section> },
    { id: "scoring", label: "Scoring Reference", content: scoring },
  ] : [];

  return (
    <>
      <header className="showcase-hero">
        <div>
          <p className="showcase-eyebrow">{studentMode ? "Student report" : "School report"} · {cohort}</p>
          <h1>{studentMode ? active?.learner.label ?? "Student reports" : school.name}</h1>
          {active && <p>{school.name} · {active.learner.section}</p>}
          {matchedWorkbook && !studentMode && <p className="showcase-matched"><FileSpreadsheet size={15} /> Matched workbook: {matchedWorkbook}</p>}
        </div>
        <img src={logo} alt="Zayd" />
      </header>
      {!studentMode && <div className="showcase-card showcase-report-filters"><ReportFilters selection={selection}
        onChange={(next) => navigate(reportUrl(next, "school"), { replace: true })} /></div>}
      <div className="showcase-result-toolbar">
        <Link to={studentMode ? schoolUrl + "&section=students" : reportUrl(selection)}><ArrowLeft size={16} />{studentMode ? "Back to school report" : "Back to upload"}</Link>
        {(!studentMode ? school.total > 0 : active) && <Button onClick={() => void download()} disabled={exporting}>
          <Download size={16} />{exporting ? "Preparing PDF…" : studentMode ? "Download student PDF" : "Download school PDF"}
        </Button>}
      </div>
      {exportError && <p role="alert" className="showcase-error">{exportError}</p>}
      {expectsTemplate && !source && <section className="showcase-card">
        <h2>Prepared HTML report</h2>
        {checkingTemplate ? <p role="status">Checking for the prepared report…</p> : <>
          <p className="showcase-muted">The prepared report data isn’t available from this server. You can use the workbook view below or import the supplied source data into the Zayd report.</p>
          <div className="showcase-roster-filters"><label>Import prepared report data
            <input type="file" accept=".html,.htm,text/html" disabled={openingTemplate} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              void openTemplate(file);
            }} />
          </label></div>
          {openingTemplate && <p role="status">Checking the selected HTML report…</p>}
          {templateError && <p role="alert" className="showcase-error">{templateError}</p>}
        </>}
      </section>}
      {studentMode && learners.length > 0 && <section className="showcase-card showcase-report-filters">
        <div className="showcase-roster-filters"><label>Student
          <select value={active?.key ?? ""} onChange={(event) => {
            const next = learners.find(({ key }) => key === event.target.value);
            if (next) navigate(reportUrl(selection, "student", { workbook: next.source.workbook.sha256, id: next.learner.id }));
          }}>
            <option value="" disabled>Choose a student</option>
            {learners.map(({ key, learner }) => <option key={key} value={key}>{learner.label} · {learner.section}</option>)}
          </select>
        </label></div>
      </section>}
      {!studentMode && !source?.math && !(expectsTemplate && checkingTemplate) && classes.length > 0 && <div className="showcase-roster-filters showcase-class-filter">
        <label>Class <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
          <option value="">All classes</option>{classes.map((item) => <option key={item}>{item}</option>)}
        </select></label>
      </div>}
      {!studentMode && source?.math
        ? <MathReport source={source.math} section={params.get("section")} school={school.name} grade={grade} onChange={changeSection} />
        : expectsTemplate && checkingTemplate
        ? null
        : studentMode && !active
        ? <section className="showcase-card">
          <p role="status">{pending && student ? "Loading student report…" : "Choose a learner to view their individual results."}</p>
          <Link className="showcase-report-link" to={schoolUrl + "&section=students"}>Open student roster</Link>
        </section>
        : <ReportSections tabs={studentMode ? studentTabs : schoolTabs} active={params.get("section")} onChange={changeSection} />}
    </>
  );
}
