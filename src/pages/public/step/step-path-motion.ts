/** A lightly angled reveal each time the study pathways return into view. */
export function mountStepPaths(root: HTMLElement) {
  const group = root.querySelector<HTMLElement>(".paths-grid")!;
  const cards = Array.from(group.querySelectorAll<HTMLElement>(".path"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const played = new Set<Element>();
  const animations: Animation[] = [];
  function reveal(card: HTMLElement, index: number, desktop: boolean) {
    if (played.has(card)) return;
    played.add(card);
    if (reduced.matches) return;
    const center = card.classList.contains("featured");
    const side = index === 0 ? -1 : 1;
    animations.push(card.animate([
      { opacity: .15, filter: "blur(4px)", transform: center ? "translateY(24px) scale(.96)" : `translate(${desktop ? side * 34 : 0}px, 22px) rotate(${desktop ? side * 1.2 : 0}deg) scale(.98)` },
      { opacity: 1, filter: "blur(0px)", transform: "translate(0, 0) rotate(0deg) scale(1)" },
    ], { duration: center ? 800 : 1000, delay: desktop ? (center ? 0 : 180 + index * 60) : 0, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" }));
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) {
        if (entry.target === group) { stop(); played.clear(); }
        else if (innerWidth <= 1020) played.delete(entry.target);
        return;
      }
      if (!entry.isIntersecting || entry.intersectionRatio < .15) return;
      if (entry.target === group && innerWidth > 1020) {
        cards.forEach((card, index) => reveal(card, index, true));
      } else if (entry.target !== group && innerWidth <= 1020) {
        reveal(entry.target as HTMLElement, cards.indexOf(entry.target as HTMLElement), false);
      }
    });
  }, { threshold: [0, .15] });
  observer.observe(group);
  cards.forEach(card => observer.observe(card));
  const stop = () => animations.forEach(animation => animation.cancel());
  reduced.addEventListener("change", stop, { signal: controller.signal });
  return () => { observer.disconnect(); controller.abort(); stop(); };
}
