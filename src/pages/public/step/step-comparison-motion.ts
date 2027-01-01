/** Reveal each comparison card once per page visit. */
export function mountStepComparison(root: HTMLElement) {
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".diff-card"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const played = new Set<Element>();
  const animations = new Map<Element, Animation>();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting && entry.intersectionRatio >= .2 && !played.has(entry.target)) {
        played.add(entry.target);
        observer.unobserve(entry.target);
        if (reduced.matches) return;
        animations.get(entry.target)?.cancel();
        animations.set(entry.target, entry.target.animate([
          { opacity: .15, filter: "blur(10px)", translate: "-14px 12px" },
          { opacity: 1, filter: "blur(0)", translate: "0 0" },
        ], { duration: 1100, delay: cards.indexOf(entry.target as HTMLElement) * 100, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" }));
      }
    });
  }, { threshold: [0, .2] });
  cards.forEach(card => observer.observe(card));
  const stop = () => { animations.forEach(animation => animation.cancel()); animations.clear(); };
  reduced.addEventListener("change", stop, { signal: controller.signal });
  return () => { observer.disconnect(); controller.abort(); stop(); };
}
