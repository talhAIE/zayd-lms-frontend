/** Subtle, one-time entrances for the course-date cards. */
export function mountStepDates(root: HTMLElement) {
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".date-card"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const animations: Animation[] = [];
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || entry.intersectionRatio < .15) return;
      observer.unobserve(entry.target);
      if (reduced.matches) return;
      animations.push(entry.target.animate([
        { opacity: .4, transform: "translateY(16px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 700, delay: cards.indexOf(entry.target as HTMLElement) * 120, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" }));
    });
  }, { threshold: [0, .15] });
  cards.forEach(card => observer.observe(card));
  const stop = () => animations.forEach(animation => animation.cancel());
  reduced.addEventListener("change", stop, { signal: controller.signal });
  return () => { observer.disconnect(); controller.abort(); stop(); };
}
