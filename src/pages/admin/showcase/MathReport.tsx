import { useState } from "react";
import { Button } from "@/components/ui/button";
import { mathBandLabels, type MathBand, type MathSource } from "./mathSource";
import { ReportSections } from "./ReportSections";

const colors = ["#065ff0", "#22a8a0", "#df913d"];
const bands = ["on", "dev", "found"] as const;
const percent = (value: number, total: number) => total ? Math.round(value / total * 100) + "%" : "—";

function MathBar({ label, correct, total, precise }: { label: string; correct: number; total: number; precise?: boolean }) {
  const share = total ? correct / total * 100 : 0;
  return <div className="showcase-math-bar">
    <div><strong>{label}</strong><span>{correct}/{total} · {precise && total ? share.toFixed(1) + "%" : percent(correct, total)}</span></div>
    <div className="showcase-bar" aria-hidden="true"><span style={{ width: share + "%", background: "#065ff0" }} /></div>
  </div>;
}

export function MathReport({ source, school, grade, section, onChange }: {
  source: MathSource; school: string; grade: number; section: string | null; onChange: (id: string) => void;
}) {
  const [domain, setDomain] = useState("all");
  const [query, setQuery] = useState("");
  const [band, setBand] = useState<MathBand | "all">("all");
  const [selected, setSelected] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const scored = source.students.filter((student) => student.band !== "abs" && student.score !== null);
  const maximum = source.items.length;
  const marks = scored.map((student) => Number(student.score)).sort((a, b) => a - b);
  const average = marks.reduce((total, value) => total + value, 0) / (marks.length || 1);
  const median = marks.length ? (marks[Math.floor((marks.length - 1) / 2)] + marks[Math.floor(marks.length / 2)]) / 2 : null;
  const domainStats = source.domains.map((label, index) => {
    const items = source.items.filter((item) => item.domain === index);
    return { label, index, items, correct: items.reduce((sum, item) => sum + item.correct, 0) };
  });
  const domainOrder = [...domainStats].sort((a, b) => a.correct / a.items.length - b.correct / b.items.length);
  const student = source.students.find((item) => item.id === selected);
  const studentScore = student && student.band !== "abs" && student.score !== null;
  const missed = studentScore ? source.items.filter((item) => student.answers?.[item.q - 1] === 0) : [];
  const ratios = studentScore ? domainStats.map(({ index, items }) => (student.domains[index] ?? 0) / items.length) : [];
  const priority = domainStats.filter(({ index }) => ratios[index] < 1 && ratios[index] === Math.min(...ratios));
  const filtered = source.students.filter((item) => (band === "all" || item.band === band) &&
    (item.name.toLowerCase().includes(query.trim().toLowerCase()) || item.id === query.trim()));
  const focus = source.drills[0];
  const correctOn = (q: number) => source.items.find((item) => item.q === q)?.correct ?? 0;

  async function downloadStudent() {
    if (!student || exporting) return;
    setExporting(true);
    setError("");
    try {
      const { saveDetailPdf } = await import("./detailPdf");
      const blocks = [{ title: "Assessment summary", rows: [
        ["Placement", mathBandLabels[student.band]],
        ["Score", studentScore ? student.score + "/" + maximum + " · " + percent(Number(student.score), maximum) : "Not assessed"],
      ] }];
      if (studentScore) {
        blocks.push({ title: "Performance by domain", rows: domainStats.map(({ label, index, items }) => [label, student.domains[index] + "/" + items.length]) });
        if (priority.length) blocks.push({ title: "Suggested practice", rows: priority.map(({ label, index }) => [label, source.practice[index]]) });
        if (missed.length) blocks.push({ title: "Questions to review", rows: missed.map(({ q, skill }) => ["Question " + q, skill]) });
      }
      await saveDetailPdf({ kind: "Student report", title: student.name,
        subtitle: school + " · Grade " + grade + " · Math",
        filename: "zayd-student-" + student.id + "-grade-" + grade + "-math", blocks });
    } catch {
      setError("The student PDF could not be created. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return <ReportSections active={section} onChange={onChange} tabs={[
    { id: "overview", label: "Overview", content: <>
      {grade === 2 && <p className="showcase-note">Preliminary results. Check the reconstructed answer key against the teacher guide before using placements, especially the length question (Q3).</p>}
      <div className="showcase-kpis showcase-math-kpis">{[
        ["Average", percent(average, maximum), average.toFixed(1) + "/" + maximum + " points"],
        ["Assessed", marks.length + "/" + source.students.length, "Learners in the class"],
        ["Absent", String(source.students.length - marks.length), "No score or placement"],
        ["Median", median === null ? "—" : median + "/" + maximum, marks.length ? "Range: " + marks[0] + " to " + marks[marks.length - 1] : "No recorded scores"],
      ].map(([label, value, note]) => <div className="showcase-card" key={label}><span>{label}</span><strong>{value}</strong><span>{note}</span></div>)}</div>
      <section className="showcase-card"><h2>Placement distribution</h2>
        <p className="showcase-muted">Proposed score bands. Absent learners are excluded.</p>
        <div className="showcase-legend">{bands.map((item, i) => {
          const count = scored.filter((row) => row.band === item).length;
          return <span key={item}><i style={{ background: colors[i] }} />{mathBandLabels[item]}: {count} ({percent(count, scored.length)})</span>;
        })}</div>
        <div className="showcase-bar" aria-hidden="true">{bands.map((item, i) =>
          <span key={item} style={{ background: colors[i], width: (scored.length ? scored.filter((row) => row.band === item).length / scored.length * 100 : 0) + "%" }} />)}</div>
      </section>
      <div className="showcase-detail-layout">
        <section className="showcase-card"><h2>Performance by domain</h2>
          {domainOrder.map(({ label, index, correct, items }) =>
            <MathBar key={label} label={label} correct={correct} total={items.length * scored.length} precise={grade === 2 && index === 3} />)}
          {grade === 1 && <p className="showcase-caption showcase-muted">Measurement is based on one question.</p>}
          {grade === 2 && <p className="showcase-caption showcase-muted">The class report displays Measurement and data as 48%; the item totals give 48.5% to one decimal place.</p>}
        </section>
        <section className="showcase-card"><h2>Teaching priority</h2>
          {grade === 1 ? <>
            <h3>Start with shape properties</h3>
            <p>{correctOn(5)} of {scored.length} identified shapes with the same number of sides.</p>
            <p className="showcase-caption showcase-muted">{scored.filter((row) => row.answers?.[7] === 1 && row.answers[4] === 0).length} learners identified a circle but missed the question about comparing sides. Start by tracing and counting sides on different shapes.</p>
          </> : <>
            <h3>Start with comparing data and equations</h3>
            <p>{correctOn(5)} of {scored.length} answered the tally-chart comparison correctly. {correctOn(8)} of {scored.length} identified the correct equation.</p>
            <p className="showcase-caption showcase-muted">Convert tally marks to numbers before comparing. Then use counters on both sides of an equation to check that the amounts are equal.</p>
          </>}
          <p className="showcase-caption showcase-muted">{focus.questions.map((q) => "Q" + q + ": " + source.items.find((item) => item.q === q)?.correct + "/" + scored.length).join(" · ")}</p>
        </section>
      </div>
    </> },
    { id: "skills", label: "Skills & Questions", content: <>
      <section className="showcase-card"><h2>Domain results</h2>{domainOrder.map(({ label, index, correct, items }) =>
        <MathBar key={label} label={label} correct={correct} total={items.length * scored.length} precise={grade === 2 && index === 3} />)}</section>
      <section className="showcase-card"><h2>Question analysis</h2>
        <div className="showcase-roster-filters"><label>Domain <select value={domain} onChange={(event) => setDomain(event.target.value)}>
          <option value="all">All domains</option>{source.domains.map((label, index) => <option key={label} value={index}>{label}</option>)}
        </select></label></div>
        {[...source.items].filter((item) => domain === "all" || item.domain === Number(domain)).sort((a, b) => a.correct - b.correct)
          .map((item) => <MathBar key={item.q} label={"Q" + item.q + " · " + item.skill} correct={item.correct} total={scored.length} />)}
      </section>
    </> },
    { id: "students", label: "Student Results", content: <div className="showcase-detail-layout">
      <section className="showcase-card"><h2>Student results</h2>
        <div className="showcase-roster-filters">
          <label>Find a student <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <label>Placement <select value={band} onChange={(event) => setBand(event.target.value as MathBand | "all")}>
            <option value="all">All placements</option>{[...bands, "abs" as const].map((item) => <option key={item} value={item}>{mathBandLabels[item]}</option>)}
          </select></label>
        </div>
        <div className="showcase-math-students">{filtered.map((item) => <button key={item.id} type="button" aria-pressed={selected === item.id}
          onClick={() => { setSelected(item.id); setError(""); }}><span>{item.name}</span><span>{item.band === "abs" ? "Absent" : item.score + "/" + maximum}</span></button>)}</div>
        {!filtered.length && <p>No students match these filters.</p>}
      </section>
      <section className="showcase-card"><h2>{student?.name ?? "Student details"}</h2>
        {!student && <p>Select a student to view their score, placement, and questions to review.</p>}
        {student && <>
          <p>{mathBandLabels[student.band]}{studentScore && " · " + student.score + "/" + maximum + " · " + percent(Number(student.score), maximum)}</p>
          {studentScore && domainStats.map(({ label, index, items }) =>
            <MathBar key={label} label={label} correct={student.domains[index] ?? 0} total={items.length} />)}
          {!!priority.length && <><h3>Suggested practice</h3>{priority.map(({ label, index }) => <p key={label}><strong>{label}: </strong>{source.practice[index]}</p>)}</>}
          {studentScore && <><h3>Questions to review</h3>{missed.length ? <ul className="showcase-source-notes">{missed.map(({ q, skill }) =>
            <li key={q}>Q{q} · {skill}{grade === 2 && q === 3 ? " (answer key under review)" : ""}</li>)}</ul> : <p>No errors were recorded.</p>}</>}
          <Button type="button" className="mt-4" disabled={exporting} onClick={() => void downloadStudent()}>{exporting ? "Preparing PDF…" : "Download student PDF"}</Button>
          {error && <p role="alert" className="showcase-error">{error}</p>}
        </>}
      </section>
    </div> },
    { id: "support", label: "Support Plan", content: <section className="showcase-card"><h2>Support plan</h2>
      {source.drills.map(({ title, questions, teach, check }) =>
        <div className="showcase-math-drill" key={title}><h3>{title}</h3>
          <p className="showcase-muted">{questions.map((q) => "Q" + q + ": " + source.items.find((item) => item.q === q)?.correct + "/" + scored.length).join(" · ")}</p>
          <p><strong>Practice: </strong>{teach}</p><p><strong>Check: </strong>{check}</p>
        </div>)}
    </section> },
  ]} />;
}
