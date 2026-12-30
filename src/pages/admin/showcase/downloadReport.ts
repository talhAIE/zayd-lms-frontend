import { jsPDF } from "jspdf";
import logo from "@/assets/zayd-logo.png";
import {
  bandColors, bandLabels, subjectName,
  sum, type Report,
} from "./reportData";

const ink = "#102643";
const muted = "#465b74";
const blue = "#065ff0";
const teal = "#11918b";
const rule = "#dce6f0";
const left = 15;
const width = 180;

type TextOptions = {
  size?: number;
  bold?: boolean;
  color?: string;
  align?: "left" | "right" | "center";
};

export async function downloadReport({ selection, comparison }: Report) {
  const image = new Image();
  image.src = logo;
  await image.decode();
  const mark = document.createElement("canvas");
  mark.height = 300;
  mark.width = Math.round(mark.height * image.naturalWidth / image.naturalHeight);
  const drawing = mark.getContext("2d");
  if (!drawing) throw Error("Unable to render Zayd logo");
  drawing.drawImage(image, 0, 0, mark.width, mark.height);

  const pdf = new jsPDF({ format: "a4", unit: "mm", compress: true, putOnlyUsedFonts: true });
  const cohort = `Grade ${selection.grade} / ${subjectName(selection.subject)}`;
  pdf.setProperties({ title: `Zayd School Comparison | ${cohort}`, author: "Zayd" });

  function style({ size = 9, bold = false, color = ink }: TextOptions) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  }

  function write(text: string | string[], x: number, y: number, options: TextOptions = {}) {
    style(options);
    pdf.text(text, x, y, { align: options.align ?? "left", lineHeightFactor: 1.27 });
  }

  function panel(x: number, y: number, w: number, h: number, fill = "#ffffff") {
    pdf.setFillColor(fill);
    pdf.setDrawColor(rule);
    pdf.setLineWidth(.25);
    pdf.roundedRect(x, y, w, h, 2.4, 2.4, "FD");
  }

  function line(x: number, y: number, w: number) {
    pdf.setDrawColor(rule);
    pdf.setLineWidth(.23);
    pdf.line(x, y, x + w, y);
  }

  function brand(x: number, y: number, height: number) {
    pdf.addImage(mark, "PNG", x, y, height * mark.width / mark.height, height);
  }

  function masthead(height: number) {
    pdf.setFillColor("#102643");
    pdf.rect(0, 0, 210, height, "F");
    pdf.setFillColor("#1a3d68");
    pdf.triangle(144, height, 210, 0, 210, height, "F");
    pdf.setFillColor("#215183");
    pdf.triangle(174, height, 210, 14, 210, height, "F");
    pdf.setFillColor("#42d3c5");
    pdf.roundedRect(left, 9, 9, 1.1, .5, .5, "F");
  }

  masthead(53);
  write("BEGINNING-OF-YEAR DIAGNOSTIC", left, 17, { size: 9, color: "#a6ede5", bold: true });
  write("School comparison", left, 33, { size: 28, color: "#ffffff", bold: true });
  write(`${cohort.replace(" / ", "  |  ")}  |  School assessment report`, left, 42, { size: 11, color: "#dceaff" });
  pdf.setFillColor("#ffffff");
  pdf.roundedRect(166, 11, 29, 30, 3, 3, "F");
  brand(173, 15, 21);

  const stats = [
    [comparison.filter((school) => school.total > 0).length + " of 4", "Schools with results"],
    [String(sum(comparison.map((school) => school.total))), "Learners in workbooks"],
    [String(sum(comparison.map((school) => school.placed))), "Recorded placements"],
  ];
  const gap = 4;
  const statWidth = (width - gap * 2) / stats.length;
  stats.forEach(([value, label], index) => {
    const x = left + index * (statWidth + gap);
    panel(x, 48, statWidth, 26);
    write(value, x + 5, 62, { size: 23, bold: true, color: index === 2 ? teal : blue });
    write(label, x + 5, 68.7, { size: 9.2, color: muted });
  });

  write("Four-school comparison", left, 86, { size: 18, bold: true });
  const legendX = [left, left + 52, left + 93, left + 137];
  bandLabels.forEach((label, index) => {
    pdf.setFillColor(bandColors[index]);
    pdf.roundedRect(legendX[index], 92, 3.2, 3.2, .6, .6, "F");
    write(label, legendX[index] + 5, 94.8, { size: 8.9, color: muted });
  });

  const plotX = left + 55;
  const plotWidth = 70;
  const recordedX = left + 146;
  const onLevelX = left + width - 4;
  panel(left, 101, width, 65, "#ffffff");
  const columnLabel = { size: 8.1, color: muted, bold: true } as const;
  write("School", left + 4, 107.1, columnLabel);
  write("Placement mix", plotX, 107.1, columnLabel);
  write("Recorded / total", recordedX, 107.1, { ...columnLabel, align: "center" });
  write("On level", onLevelX, 107.1, { ...columnLabel, align: "right" });
  line(left, 110, width);

  comparison.forEach((school, index) => {
    const top = 110 + index * 14;
    write(school.name, left + 4, top + 8.4, { size: 9.8, bold: true });
    if (school.total) {
      let x = plotX;
      school.bands.forEach((count, band) => {
        const w = plotWidth * count / school.total;
        if (w <= 0) return;
        pdf.setFillColor(bandColors[band]);
        pdf.rect(x, top + 3.2, w, 3.4, "F");
        x += w;
      });
      school.bands.forEach((count, band) => {
        const x = plotX + band * 13;
        pdf.setFillColor(bandColors[band]);
        pdf.circle(x + 1, top + 10, .85, "F");
        write(String(count), x + 3, top + 11.1, { size: 8.1, color: muted });
      });
      write(`${school.placed} / ${school.total}`, recordedX, top + 8.4, { size: 9.5, align: "center" });
    } else {
      write("No supplied results", plotX, top + 8.4, { size: 9.2, color: muted });
      write("-", recordedX, top + 8.4, { size: 9.2, color: muted, align: "center" });
    }
    const share = school.placed ? Math.round(school.bands[0] / school.placed * 100) + "%" : "-";
    write(share, onLevelX, top + 8.4, { size: 11.1, bold: Boolean(school.placed), align: "right" });
    if (index < comparison.length - 1) line(left, top + 14, width);
  });
  write("Bars include all supplied learners. On-level percentages use recorded placements.", left, 172, { size: 8.6, color: muted });

  panel(left, 184, width, 29, "#f1f9f8");
  write("Reading the comparison", left + 5, 193, { size: 12, bold: true });
  write("The coloured bands show the recorded placement mix and learners without a placement.", left + 5, 200, { size: 9, color: muted });
  write("Use the individual school report for skill averages, benchmarks, and student details.", left + 5, 206, { size: 9, color: muted });

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    line(left, 282, width);
    write("ZAYD", left, 289, { size: 8.2, bold: true, color: blue });
    write("School comparison", left + 12, 289, { size: 8.2, color: muted });
    write(`${page} / ${pages}`, left + width, 289, { size: 8, color: muted, align: "right" });
  }
  pdf.save(`zayd-comparison-grade-${selection.grade}-${selection.subject}.pdf`);
}
