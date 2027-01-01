/** A restrained, one-time stagger for the four explanation cards. */
export function mountStepLayers(root: HTMLElement) {
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".layers .layer"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const animations: Animation[] = [];
  let frame = 0;
  function updateScroll() {
    frame = 0;
    if (reduced.matches) return;
    cards.forEach((card, index) => {
      const previous = parseFloat(card.style.getPropertyValue("--step-layer-scroll")) || 0;
      const bounds = card.getBoundingClientRect();
      const center = bounds.top - previous + bounds.height / 2;
      const progress = Math.max(-.5, Math.min(.5, (center - innerHeight / 2) / innerHeight));
      card.style.setProperty("--step-layer-scroll", `${(progress * (10 + index * 2)).toFixed(2)}px`);
    });
  }
  function scheduleScroll() { if (!frame) frame = requestAnimationFrame(updateScroll); }
  window.addEventListener("scroll", scheduleScroll, { passive: true, signal: controller.signal });
  window.addEventListener("resize", scheduleScroll, { signal: controller.signal });
  scheduleScroll();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || entry.intersectionRatio < .15) return;
      observer.unobserve(entry.target);
      if (reduced.matches) return;
      animations.push(entry.target.animate([
        { opacity: .2, filter: "blur(4px)", transform: "translateY(20px)" },
        { opacity: 1, filter: "blur(0px)", transform: "translateY(0)" },
      ], { duration: 750, delay: cards.indexOf(entry.target as HTMLElement) * 100, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" }));
    });
  }, { threshold: [0, .15] });
  cards.forEach(card => observer.observe(card));
  const stop = () => { animations.forEach(animation => animation.cancel()); cancelAnimationFrame(frame); frame = 0; cards.forEach(card => card.style.removeProperty("--step-layer-scroll")); };
  reduced.addEventListener("change", () => { stop(); scheduleScroll(); }, { signal: controller.signal });
  return () => { observer.disconnect(); controller.abort(); stop(); };
}
