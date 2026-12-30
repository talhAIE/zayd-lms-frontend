import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import logo from "@/assets/zayd-logo.png";

export type DetailBlock = { title: string; headers?: string[]; rows: string[][] };

type DetailReport = {
  kind: "School report" | "Student report";
  title: string;
  subtitle: string;
  filename: string;
  blocks: DetailBlock[];
};

export async function saveDetailPdf(report: DetailReport) {
  const stage = document.createElement("div");
  stage.className = "showcase-pdf-stage";
  stage.setAttribute("aria-hidden", "true");
  document.body.append(stage);

  function element(tag: string, parent: HTMLElement, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  const pages: HTMLElement[] = [];
  const contents: HTMLElement[] = [];
  const [summary, ...remainingBlocks] = report.blocks;
  const highlightCount = report.kind === "School report" ? 4 : 2;
  const highlights = (summary?.rows ?? []).slice(0, highlightCount);
  const highlightSummary = highlights.length > 0 && highlights.every((row) => row.length === 2 && row[1].length <= 96);
  const blocks = highlightSummary
    ? [{ ...summary, rows: summary.rows.slice(highlights.length) }, ...remainingBlocks]
    : report.blocks;

  function newPage() {
    const page = element("article", stage);
    const firstPage = pages.length === 0;
    if (!firstPage) page.className = "showcase-pdf-continuation";
    const header = element("header", page);
    const badge = element("div", header);
    badge.className = "showcase-pdf-brand";
    const image = document.createElement("img");
    image.src = logo;
    image.alt = "Zayd";
    badge.append(image);
    const subtitle = firstPage && highlightSummary && highlights.length === summary.rows.length
      ? report.kind + " / " + summary.title : report.kind;
    element("p", header, subtitle).className = "showcase-pdf-kicker";
    element("h1", header, report.title);
    element("p", header, report.subtitle);
    if (firstPage && highlightSummary) {
      const cards = element("div", page);
      cards.className = "showcase-pdf-highlights";
      for (const [label, value] of highlights) {
        const card = element("div", cards);
        const result = element("strong", card, value);
        result.dir = "auto";
        if (value.length > 14) result.className = "showcase-pdf-highlight-text";
        element("span", card, label);
      }
    }
    const body = element("main", page);
    pages.push(page);
    contents.push(body);
    return body;
  }

  try {
    await document.fonts.ready;
    let body = newPage();
    const contentLimit = (content: HTMLElement) => 1123 - content.offsetTop - 66;
    for (const block of blocks) {
      if (!block.rows.length) continue;
      function openSection(continued: boolean) {
        const section = element("section", body);
        if (block.title === "Scoring reference") section.className = "showcase-pdf-reference";
        element("h2", section, continued ? block.title + " (continued)" : block.title);
        const table = element("table", section);
        if (block.headers) {
          const head = element("tr", element("thead", table));
          block.headers.forEach((label) => element("th", head, label));
        }
        return { section, rows: element("tbody", table) };
      }
      let table = openSection(false);
      for (const [index, cells] of block.rows.entries()) {
        const row = element("tr", table.rows);
        cells.forEach((value) => { element("td", row, value).dir = "auto"; });
        if (body.scrollHeight > contentLimit(body) && (body.children.length > 1 || table.rows.children.length > 1)) {
          row.remove();
          if (!table.rows.children.length) table.section.remove();
          body = newPage();
          table = openSection(index > 0);
          table.rows.append(row);
        }
      }
    }
    await Promise.all(pages.map((page) => page.querySelector("img")?.decode()));
    const pdf = new jsPDF({ format: "a4", unit: "mm", compress: true });
    pdf.setProperties({ title: report.kind + " | " + report.title, author: "Zayd" });
    for (const [index, page] of pages.entries()) {
      const content = contents[index];
      // Scale exceptional long notes onto the page without dropping rows.
      if (content.scrollHeight > contentLimit(content)) {
        const scale = contentLimit(content) / content.scrollHeight;
        content.style.transformOrigin = "top left";
        content.style.transform = "scale(" + scale + ")";
        content.style.width = "calc(100% / " + scale + ")";
      }
      const footer = element("footer", page);
      footer.className = "showcase-pdf-footer";
      const footerLabel = element("div", footer);
      element("strong", footerLabel, "ZAYD");
      element("span", footerLabel, report.kind);
      element("span", footer, (index + 1) + " / " + pages.length);
      const canvas = await html2canvas(page, { scale: 2, backgroundColor: "#ffffff", logging: false });
      if (index) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", .95), "JPEG", 0, 0, 210, 297);
    }
    pdf.save(report.filename + ".pdf");
  } finally {
    stage.remove();
  }
}
