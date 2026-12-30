import { useId } from "react";
import { schools, type Selection } from "./reportData";

export function ReportFilters({ selection, onChange, disabled, comparison }: {
  selection: Selection;
  onChange: (selection: Selection) => void;
  disabled?: boolean;
  comparison?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="showcase-filters" disabled={disabled}>
      {!comparison && <div>
        <label htmlFor={id + "-school"}>School</label>
        <select id={id + "-school"} value={selection.school} onChange={(event) => onChange({ ...selection, school: event.target.value })}>
          {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
        </select>
      </div>}
      <div>
        <label htmlFor={id + "-grade"}>Grade</label>
        <select id={id + "-grade"} value={selection.grade} onChange={(event) => onChange({ ...selection, grade: Number(event.target.value) })}>
          {[1, 2, 3].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={id + "-subject"}>Subject</label>
        <select id={id + "-subject"} value={selection.subject} onChange={(event) => onChange({ ...selection, subject: event.target.value })}>
          <option value="english">English Reading</option>
          <option value="math">Math</option>
        </select>
      </div>
    </fieldset>
  );
}
