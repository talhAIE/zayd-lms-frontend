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
  function newPage() {
    const page = element("article", stage);
    const header = element("header", page);
    const image = document.createElement("img");
    image.src = logo;
    image.alt = "Zayd";
    header.append(image);
    element("p", header, report.kind);
    element("h1", header, report.title);
    element("p", header, report.subtitle);
    const body = element("main", page);
    pages.push(page);
    contents.push(body);
    return body;
  }

  try {
    await document.fonts.ready;
    let body = newPage();
    const contentLimit = (content: HTMLElement) => 1123 - content.offsetTop - 66;
    for (const block of report.blocks) {
      if (!block.rows.length) continue;
      function openSection(continued: boolean) {
        const section = element("section", body);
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
      const footer = element("footer", page, "ZAYD  /  " + report.kind + "       " + (index + 1) + " / " + pages.length);
      footer.className = "showcase-pdf-footer";
      const canvas = await html2canvas(page, { scale: 2, backgroundColor: "#ffffff", logging: false });
      if (index) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", .95), "JPEG", 0, 0, 210, 297);
    }
    pdf.save(report.filename + ".pdf");
  } finally {
    stage.remove();
  }
}
