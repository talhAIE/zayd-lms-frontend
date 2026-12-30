import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, BarChart3, Building2, Download, FileSpreadsheet, UploadCloud } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import logo from "@/assets/zayd-logo.png";
import {
  bandColors, bandLabels, buildReport, comparisonNote, filesFor, parseSelection, reportUrl,
  schools, subjectName, sum, workbooks, type Report, type Selection,
} from "./reportData";
import { ReportFilters } from "./ReportFilters";
import { IndividualReports } from "./IndividualReports";
import { loadStudentWorkbook, type StudentWorkbook } from "./preparedStudents";
import "./showcase.css";

function Upload({ initial, onWorkbook }: { initial: Selection; onWorkbook: (data: StudentWorkbook) => void }) {
  const navigate = useNavigate();
  const [selection, setSelection] = useState(initial);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const available = filesFor(selection);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!file || !/\.xlsx$/i.test(file.name) || file.size === 0 || file.size > 10 * 1024 * 1024) {
      setError("Choose a non-empty Excel .xlsx workbook up to 10 MB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const bytes = await file.arrayBuffer();
      const buffer = await crypto.subtle.digest("SHA-256", bytes);
      const hash = Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const match = workbooks.find((workbook) => workbook.sha256 === hash);
      if (!match) {
        setError("This file doesn’t match a prepared workbook. Choose an original showcase workbook or open a prepared report below.");
        return;
      }
      if (!available.includes(match)) {
        const school = schools.find((item) => item.id === match.school)?.name;
        setError(`This workbook is for ${school}, Grade ${match.grade}, ${subjectName(match.subject)}. Update the report selection to open it.`);
        return;
      }
      const uploaded = await loadStudentWorkbook(match, new AbortController().signal, bytes);
      onWorkbook(uploaded);
      navigate(reportUrl(selection, "school"), { state: { matchedWorkbook: match.name } });
    } catch {
      setError("The workbook could not be checked in this browser. You can still open the prepared report.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="showcase-hero">
        <div>
          <p className="showcase-eyebrow"><BarChart3 size={16} /> Diagnostic reports</p>
          <h1>School assessment reports</h1>
          <p>Open prepared diagnostics, compare school results, and download a Zayd-branded PDF.</p>
        </div>
        <img src={logo} alt="Zayd" />
      </header>
      <div className="showcase-upload-layout">
        <form className="showcase-card" onSubmit={submit}>
          <h2>Upload an Excel workbook</h2>
          <p className="showcase-muted">Choose a school, grade, and subject. A matching workbook opens the prepared report for that school and selection.</p>
          <ReportFilters disabled={busy} selection={selection} onChange={(next) => { setSelection(next); setError(""); }} />
          <label className="showcase-drop">
            <UploadCloud size={27} aria-hidden="true" />
            <strong>{file?.name ?? "Choose an Excel workbook"}</strong>
            <span>.xlsx · Up to 10 MB</span>
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-label="Choose an Excel workbook" disabled={busy} onChange={(event) => { setFile(event.target.files?.[0]); setError(""); }} />
          </label>
          {error && <p role="alert" className="showcase-error">{error}</p>}
          <div className="showcase-actions">
            <Button type="submit" disabled={busy || !file || !available.length}>
              {busy ? "Checking workbook…" : "View report"} <ArrowRight size={16} />
            </Button>
            <Button asChild variant="outline">
              <Link to={reportUrl(selection, "school")}>Preview prepared report</Link>
            </Button>
          </div>
          <p className="showcase-muted showcase-caption">Files are checked in this browser. This demo uses prepared results.</p>
        </form>
        <aside className="showcase-card showcase-sources">
          <div className="showcase-icon"><FileSpreadsheet size={21} /></div>
          <h2>Prepared workbooks</h2>
          {available.length ? (
            <ul>{available.map((workbook) => <li key={workbook.sha256}>{workbook.name}</li>)}</ul>
          ) : <p className="showcase-muted">There is no supplied workbook for this selection. Open the prepared report to see comparison coverage.</p>}
          <div className="showcase-divider" />
          <h3>Schools in the comparison</h3>
          <ul>{schools.map((school) => <li key={school.id}><Building2 size={15} aria-hidden="true" />{school.name}</li>)}</ul>
        </aside>
      </div>
    </>
  );
}

function SchoolComparison({ report }: { report: Report }) {
  return (
    <section className="showcase-card">
      <h2>Four-school comparison</h2>
      <p className="showcase-muted">{comparisonNote}</p>
      <div className="showcase-legend">
        {bandLabels.map((label, index) => <span key={label}><i style={{ background: bandColors[index] }} />{label}</span>)}
      </div>
      <div className="showcase-comparison">
        {report.comparison.map((school) => (
          <div className="showcase-school" key={school.id}>
            <div className="showcase-school-name">
              <strong>{school.name}</strong>
              <span>{school.total ? `${school.placed} of ${school.total} with placement` : "No supplied results"}</span>
            </div>
            {school.total > 0 && (
              <>
                <div className="showcase-bar" aria-hidden="true">
                  {school.bands.map((count, index) => <span key={bandLabels[index]} style={{ width: `${count / school.total * 100}%`, background: bandColors[index] }} />)}
                </div>
                <div className="showcase-band-counts">
                  {school.bands.map((count, index) => <span key={bandLabels[index]} aria-label={`${bandLabels[index]}: ${count}`}><i style={{ background: bandColors[index] }} />{count}</span>)}
                  <strong>{school.placed ? Math.round(100 * school.bands[0] / school.placed) + "% on level" : "No placements"}</strong>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Comparison({ selection }: { selection: Selection }) {
  const navigate = useNavigate();
  const report = buildReport(selection);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setExporting(true);
    setError("");
    try {
      const { downloadReport } = await import("./downloadReport");
      await downloadReport(report);
    } catch {
      setError("The comparison PDF could not be created. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <header className="showcase-hero">
        <div><p className="showcase-eyebrow">Grade {selection.grade} · {subjectName(selection.subject)}</p>
          <h1>School comparison</h1><p>Compare the recorded placement results across the four schools.</p></div>
        <img src={logo} alt="Zayd" />
      </header>
      <section className="showcase-card showcase-report-filters" aria-label="Comparison filters">
        <ReportFilters comparison selection={selection} onChange={(next) => navigate(reportUrl(next, "comparison"), { replace: true })} />
      </section>
      <div className="showcase-result-toolbar">
        <Link to={reportUrl(selection)}><ArrowLeft size={16} /> Back to upload</Link>
        <Button onClick={() => void download()} disabled={exporting}><Download size={16} />{exporting ? "Preparing PDF…" : "Download comparison PDF"}</Button>
      </div>
      {error && <p role="alert" className="showcase-error">{error}</p>}
      <div className="showcase-kpis">
        {[
          ["Schools with results", report.comparison.filter((school) => school.total > 0).length + " / 4"],
          ["Learners in supplied workbooks", sum(report.comparison.map((school) => school.total))],
          ["Placements recorded", sum(report.comparison.map((school) => school.placed))],
        ].map(([label, value]) => <div className="showcase-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <SchoolComparison report={report} />
    </>
  );
}

export default function ShowcaseReports() {
  const [params] = useSearchParams();
  const selection = parseSelection(params);
  const location = useLocation();
  const path = location.pathname.replace(/\/$/, "");
  const view = path.endsWith("/comparison") ? "comparison" : path.endsWith("/student") ? "student" :
    path.endsWith("/results") ? "school" : "upload";
  const [uploaded, setUploaded] = useState<Record<string, StudentWorkbook>>({});
  const matchedWorkbook = location.state?.matchedWorkbook;
  const tabs = [
    ["upload", "Upload workbook"], ["comparison", "School comparison"],
    ["school", "School report"], ["student", "Student report"],
  ] as const;
  const learner = params.get("learner");
  const workbook = params.get("workbook");
  return (
    <div className="showcase">
      <nav className="showcase-report-nav" aria-label="Report views">
        {tabs.map(([key, label]) => <Link key={key} to={reportUrl(selection, key)}
          aria-current={view === key ? "page" : undefined}>{label}</Link>)}
      </nav>
      {view === "upload" && <Upload initial={selection} onWorkbook={(data) => setUploaded((current) => ({ ...current, [data.workbook.sha256]: data }))} />}
      {view === "comparison" && <Comparison selection={selection} />}
      {(view === "school" || view === "student") && <IndividualReports
        key={selection.school + selection.grade + selection.subject}
        selection={selection} uploaded={uploaded}
        matchedWorkbook={typeof matchedWorkbook === "string" ? matchedWorkbook : undefined}
        studentMode={view === "student"} student={learner && workbook ? { id: learner, workbook } : undefined}
      />}
    </div>
  );
}
