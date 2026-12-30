import { useId, type ReactNode } from "react";

export type ReportSection = { id: string; label: string; content: ReactNode };

export function ReportSections({ tabs, active, onChange }: {
  tabs: ReportSection[];
  active: string | null;
  onChange: (id: string) => void;
}) {
  const id = useId();
  const selected = tabs.find((item) => item.id === active) ?? tabs[0];
  return <>
    <div className="showcase-section-tabs" role="tablist" aria-label="Report sections">
      {tabs.map((section, index) => (
        <button key={section.id} type="button" role="tab" id={id + "-" + section.id}
          aria-selected={section.id === selected.id} aria-controls={id + "-panel"}
          tabIndex={section.id === selected.id ? 0 : -1}
          onClick={() => onChange(section.id)}
          onKeyDown={(event) => {
            const target = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
              event.key === "ArrowRight" ? (index + 1) % tabs.length :
                event.key === "ArrowLeft" ? (index - 1 + tabs.length) % tabs.length : null;
            if (target === null) return;
            event.preventDefault();
            onChange(tabs[target].id);
            document.getElementById(id + "-" + tabs[target].id)?.focus();
          }}>{section.label}</button>
      ))}
    </div>
    <div className="showcase-section-panel" role="tabpanel" id={id + "-panel"}
      aria-labelledby={id + "-" + selected.id} tabIndex={0}>{selected.content}</div>
  </>;
}
