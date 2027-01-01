/** Replay the synchronized fill/count whenever the example report returns. */
export function mountStepReport(root: HTMLElement) {
  const report = root.querySelector<HTMLElement>(".report")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const rows = Array.from(report.querySelectorAll<HTMLElement>(".ready-row")).map(row => ({
    fill: row.querySelector<HTMLElement>(".bar i")!,
    label: row.querySelector<HTMLElement>(".lbl b")!,
    target: parseFloat(row.querySelector<HTMLElement>(".bar i")!.style.width),
    track: row.querySelector<HTMLElement>(".bar")!,
    name: row.querySelector(".lbl > span")!.textContent ?? "",
  }));
  let frame = 0;
  let started = false;
  let startTime = 0;
  function setValue(index: number, progress: number) {
    const row = rows[index];
    row.fill.style.width = `${row.target * progress}%`;
    row.label.textContent = `${Math.round(row.target * progress)}%`;
  }
  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    rows.forEach((_, index) => setValue(index, 1));
    report.classList.remove("step-report-filling");
  }
  rows.forEach((row, index) => {
    row.track.setAttribute("role", "progressbar");
    row.track.setAttribute("aria-label", row.name);
    row.track.setAttribute("aria-valuemin", "0");
    row.track.setAttribute("aria-valuemax", "100");
    row.track.setAttribute("aria-valuenow", String(row.target));
    row.label.setAttribute("aria-hidden", "true");
    setValue(index, reduced.matches ? 1 : 0);
  });
  function tick(time: number) {
    if (!startTime) startTime = time;
    rows.forEach((_, index) => {
      const t = Math.min(1, Math.max(0, (time - startTime - index * 100) / 1800));
      setValue(index, t * t * (3 - 2 * t));
    });
    if (time - startTime < 1800 + (rows.length - 1) * 100) frame = requestAnimationFrame(tick);
    else finish();
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) {
      cancelAnimationFrame(frame);
      frame = 0;
      started = false;
      startTime = 0;
      report.classList.remove("step-report-filling");
      rows.forEach((_, index) => setValue(index, reduced.matches ? 1 : 0));
      return;
    }
    if (started || entries[0].intersectionRatio < .15) return;
    started = true;
    startTime = 0;
    if (reduced.matches) finish();
    else { report.classList.add("step-report-filling"); frame = requestAnimationFrame(tick); }
  }, { threshold: [0, .15] });
  observer.observe(report);
  reduced.addEventListener("change", () => { if (reduced.matches) finish(); }, { signal: controller.signal });
  return () => { observer.disconnect(); controller.abort(); finish(); };
}
