import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import template from "./main-step-spotlight.html?raw";
import "./main-step-spotlight.css";

export default function MainStepSpotlight() {
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!root.current) return;
    const container = root.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    const rows = Array.from(container.querySelectorAll<HTMLElement>(".bpc-bars > div")).map(row => {
      const fill = row.querySelector<HTMLElement>(".bpc-fill")!;
      fill.dataset.target ??= String(parseFloat(fill.style.width));
      return { fill, label: row.querySelector<HTMLElement>(".bpc-bar-row > span:last-child")!, value: Number(fill.dataset.target) };
    });
    const ring = container.querySelector<HTMLElement>(".bpc-circle")!;
    const count = container.querySelector<HTMLElement>(".bpc-circle-inner")!;
    let frame = 0;
    let started = false;
    function paint(progress: number) {
      rows.forEach(row => { row.fill.style.width = `${row.value * progress}%`; row.label.textContent = `${Math.round(row.value * progress)}%`; });
      const score = 88 * progress;
      count.textContent = String(Math.round(score));
      ring.style.background = `conic-gradient(#DCF3A6 0% ${score}%, rgba(255,255,255,.16) ${score}% 100%)`;
    }
    function finish() { cancelAnimationFrame(frame); paint(1); }
    paint(reduced.matches ? 1 : 0);
    const observer = new IntersectionObserver(entries => {
      if (started || !entries[0].isIntersecting || entries[0].intersectionRatio < .2) return;
      started = true;
      observer.disconnect();
      if (reduced.matches) { finish(); return; }
      let start = 0;
      function tick(time: number) {
        if (!start) start = time;
        const t = Math.min(1, (time - start) / 1800);
        paint(t * t * (3 - 2 * t));
        if (t < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }, { threshold: [0, .2] });
    observer.observe(container);
    reduced.addEventListener("change", finish, { signal: controller.signal });
    return () => { observer.disconnect(); controller.abort(); finish(); };
  }, []);

  function openStep(event: MouseEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || !event.target.closest(".step-banner")) return;
    if ("key" in event && event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    navigate("/step");
  }
  return <div ref={root} className="main-step-spotlight" dir="rtl" lang="ar" onClick={openStep} onKeyDown={openStep} dangerouslySetInnerHTML={{ __html: template }} />;
}
