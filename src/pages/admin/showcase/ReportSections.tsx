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

export function PreparedReportFrame({ source }: { source: string }) {
  const document = new DOMParser().parseFromString(source, "text/html");
  document.querySelectorAll("base, iframe, frame, object, embed, link, meta[http-equiv]").forEach((node) => node.remove());
  document.querySelectorAll("a[href]:not([href^='#']), area[href]").forEach((node) => node.removeAttribute("href"));
  const csp = document.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'";
  document.head.prepend(csp);
  return <iframe className="showcase-source-frame" title="Original prepared assessment report"
    sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={"<!doctype html>" + document.documentElement.outerHTML} />;
}
