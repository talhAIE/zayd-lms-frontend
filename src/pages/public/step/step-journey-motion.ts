/** Sequential stair-building, distinct from the persona cards' center fan-out. */
export function mountStepJourney(root: HTMLElement) {
  const group = root.querySelector<HTMLElement>(".stairs")!;
  const cards = Array.from(group.querySelectorAll<HTMLElement>(".stair"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const played = new Set<Element>();
  const animations = new Map<Element, Animation>();
  function reveal(card: HTMLElement, index: number, rise: number, desktop: boolean) {
    if (reduced.matches || played.has(card)) return;
    played.add(card);
    animations.set(card, card.animate([
      { opacity: .12, filter: "blur(2px)", transform: `translate(${desktop && index ? 12 : 0}px, ${rise}px)` },
      { opacity: 1, filter: "blur(0px)", transform: "translate(0, -3px)", offset: .82 },
      { opacity: 1, filter: "blur(0px)", transform: "translate(0, 0)" },
    ], { duration: 850, delay: index * (desktop ? 180 : 80), easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" }));
  }
  function stop() { animations.forEach(animation => animation.cancel()); animations.clear(); }
  const observer = new IntersectionObserver(entries => {
    const desktop = innerWidth > 1020;
    entries.forEach(entry => {
      if (entry.target === group) {
        if (!entry.isIntersecting) { stop(); played.clear(); }
        else if (desktop && entry.intersectionRatio >= .15 && !played.has(cards[0])) {
          const positions = cards.map(card => card.getBoundingClientRect());
          const baseline = Math.max(...positions.map(bounds => bounds.bottom));
          cards.forEach((card, index) => reveal(card, index, baseline - positions[index].bottom + 32, true));
        }
      } else if (!desktop) {
        if (!entry.isIntersecting) { played.delete(entry.target); animations.get(entry.target)?.cancel(); }
        else if (entry.intersectionRatio >= .15) reveal(entry.target as HTMLElement, cards.indexOf(entry.target as HTMLElement), 24, false);
      }
    });
  }, { threshold: [0, .15] });
  observer.observe(group);
  cards.forEach(card => observer.observe(card));
  reduced.addEventListener("change", () => { stop(); played.clear(); }, { signal: controller.signal });
  window.addEventListener("resize", () => { stop(); played.clear(); }, { signal: controller.signal });
  return () => { observer.disconnect(); controller.abort(); stop(); };
}
