import { useEffect, useMemo, useRef, useState } from "react";
import type { DetailBlock } from "./detailPdf";

const frameCss = `
body { margin: 0 !important; }
.app { display: block !important; padding: 0 !important; min-height: 0 !important; }
.app > .rail {
  position: sticky !important; top: 0 !important; z-index: 5; min-height: 0 !important;
  padding: 8px 12px !important; margin: 0 !important; border-radius: 0 !important;
  background: #102643 !important; color: white;
}
.rail > :not(nav) { display: none !important; }
.rail nav { display: flex !important; flex-wrap: wrap; gap: 6px !important; margin: 0 !important; align-items: start; }
.rail nav button { width: auto !important; min-height: 36px !important; background: #1b3b62 !important; color: white !important; border-color: #527092 !important; }
.rail nav button:is(.active, [aria-pressed="true"]) { background: #e7f1ff !important; color: #102643 !important; }
.rail .nav-grade { border: 0 !important; }
.rail .nav-classes:not([hidden]) { display: flex !important; flex-wrap: wrap; gap: 4px; }
.app > main { margin-inline: auto !important; }
.zayd-student-pdf { margin: 8px; padding: 7px 12px; border-radius: 7px; border: 1px solid #065ff0; background: #edf5ff; color: #102643; font-weight: 700; }
`;

// This script is installed only in the verified local report's opaque sandbox.
function bindTemplate(channel: string, section: string) {
  const isMath = document.documentElement.lang === "ar";
  const sections: Record<string, string> = { students: isMath ? "students" : "reports", scoring: "guidance", support: isMath ? "plan" : "support" };
  const requested = sections[section] ?? section;
  if (/^[a-z]+$/.test(requested)) document.querySelector<HTMLButtonElement>(".rail button[data-view='" + requested + "']")?.click();

  function collect(container: HTMLElement) {
    const blocks: { title: string; headers?: string[]; rows: string[][] }[] = [];
    let body: string[][] = [];
    let label = isMath ? "تفاصيل الطالب" : "Assessment details";
    function flush() {
      if (body.length) blocks.push({ title: label, rows: body });
      body = [];
    }
    const text = (element: HTMLElement) => (element.innerText || "").replace(/\s+/g, " ").trim();
    function read(node: HTMLElement) {
      if (node.hidden || !node.getClientRects().length || node.matches("button,svg,script,style,form")) return;
      if (/^H[2-5]$/.test(node.tagName) && text(node)) {
        flush();
        label = text(node);
      } else if (node instanceof HTMLTableElement) {
        flush();
        const rows = [...node.rows].map((row) => [...row.cells].map(text));
        const headers = node.tHead ? rows.shift() : undefined;
        if (rows.length) blocks.push({ title: label, headers, rows });
      } else if (node.matches("p,li,dt,dd")) {
        const value = text(node);
        if (value) body.push([value]);
      } else if (node.children.length) {
        [...node.children].forEach((child) => { if (child instanceof HTMLElement) read(child); });
      } else if (text(node)) {
        body.push([text(node)]);
      }
    }
    [...container.children].forEach((child) => { if (child instanceof HTMLElement) read(child); });
    flush();
    return blocks;
  }

  function installAction() {
    const container = document.querySelector<HTMLElement>(isMath ? "#detail" : "#detail-body");
    const title = document.querySelector<HTMLElement>(isMath ? "#detail h2 bdi" : "#detail-title");
    if (!container || !title?.innerText.trim() || container.querySelector(".zayd-student-pdf")) return;
    if (!isMath && !container.closest("dialog[open]")) return;
    const action = document.createElement("button");
    action.className = "zayd-student-pdf";
    action.type = "button";
    action.textContent = isMath ? "تنزيل تقرير الطالب PDF" : "Download student PDF";
    action.addEventListener("click", () => {
      const subtitle = document.querySelector<HTMLElement>(isMath ? "main .head .over" : "#detail-meta")?.innerText ?? "";
      parent.postMessage({ channel, type: "student-pdf", title: title.innerText, subtitle, blocks: collect(container) }, "*");
    });
    container.prepend(action);
  }

  new MutationObserver(installAction).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["open"],
  });
  installAction();
}

function makeTemplate(source: string, channel: string, section: string) {
  const document = new DOMParser().parseFromString(source, "text/html");
  document.querySelectorAll("base, iframe, frame, object, embed, link, meta[http-equiv]").forEach((node) => node.remove());
  document.querySelectorAll("a[href]:not([href^='#']),area[href]").forEach((node) => node.removeAttribute("href"));
  const csp = document.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";
  csp.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'";
  document.head.prepend(csp);
  const style = document.createElement("style");
  style.textContent = frameCss;
  document.head.append(style);
  const bridge = document.createElement("script");
  bridge.textContent = "(" + bindTemplate.toString() + ")(" + JSON.stringify(channel) + "," + JSON.stringify(section) + ");";
  document.body.append(bridge);
  return "<!doctype html>" + document.documentElement.outerHTML;
}

function validBlocks(blocks: unknown): blocks is DetailBlock[] {
  const texts = (row: unknown): row is string[] => Array.isArray(row) &&
    row.length <= 25 && row.every((item) => typeof item === "string" && item.length <= 6000);
  return Array.isArray(blocks) && blocks.length > 0 && blocks.length <= 70 && blocks.every((block) =>
    typeof block?.title === "string" && block.title.length <= 250 &&
    (!block.headers || texts(block.headers)) &&
    Array.isArray(block.rows) && block.rows.length <= 250 && block.rows.every(texts));
}

export function SchoolTemplate({ source, section, school, cohort }: {
  source: string;
  section: string;
  school: string;
  cohort: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [channel] = useState(() => crypto.randomUUID());
  const [status, setStatus] = useState("");
  const busy = useRef(false);
  const srcDoc = useMemo(() => makeTemplate(source, channel, section), [source, channel, section]);

  useEffect(() => {
    async function onMessage(event: MessageEvent) {
      const message = event.data;
      if (event.source !== frame.current?.contentWindow || message?.channel !== channel ||
        message.type !== "student-pdf" || typeof message.title !== "string" || message.title.length > 250 ||
        typeof message.subtitle !== "string" || message.subtitle.length > 300 || !validBlocks(message.blocks) || busy.current) return;
      busy.current = true;
      setStatus("Preparing student PDF…");
      try {
        const { saveDetailPdf } = await import("./detailPdf");
        await saveDetailPdf({
          kind: "Student report", title: message.title,
          subtitle: [school, cohort, message.subtitle].filter(Boolean).join(" · "),
          filename: "zayd-student-report", blocks: message.blocks,
        });
        setStatus("Student PDF downloaded.");
      } catch {
        setStatus("The student PDF could not be created. Please try again.");
      } finally {
        busy.current = false;
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [channel, cohort, school]);

  return <section className="showcase-template">
    <iframe ref={frame} title={school + " assessment dashboard"} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={srcDoc} />
    <p role="status" className="showcase-template-status">{status}</p>
  </section>;
}
