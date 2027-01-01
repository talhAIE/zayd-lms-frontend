/** Fan the side cards out from behind the middle card on each viewport entry. */
export function mountStepPersonas(root: HTMLElement) {
  const group = root.querySelector<HTMLElement>(".personas")!;
  const cards = Array.from(group.querySelectorAll<HTMLElement>(".persona"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  let animations: Animation[] = [];
  let visible = false;
  let played = false;

  function stop() { animations.forEach(animation => animation.cancel()); animations = []; }
  function play() {
    if (!visible || played || reduced.matches) return;
    played = true;
    stop();
    const center = cards[1].getBoundingClientRect();
    const threeColumns = getComputedStyle(group).gridTemplateColumns.split(" ").length === 3;
    cards.forEach((card, index) => {
      const bounds = card.getBoundingClientRect();
      const middle = index === 1;
      const x = threeColumns && !middle ? center.left - bounds.left : 0;
      animations.push(card.animate([
        { opacity: middle ? .15 : 0, filter: "blur(8px)", transform: `translate(${x}px, ${threeColumns ? (middle ? 12 : 0) : 18}px) scale(${middle ? .97 : .94})` },
        { opacity: 1, filter: "blur(0px)", transform: "translate(0, 0) scale(1)" },
      ], {
        duration: middle ? 700 : 1150,
        delay: threeColumns ? (middle ? 0 : 200) : index * 120,
        easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards",
      }));
    });
  }
  const observer = new IntersectionObserver(entries => {
    const entry = entries[0];
    visible = entry.isIntersecting && entry.intersectionRatio >= .15;
    if (visible) play();
    else if (!entry.isIntersecting) { played = false; stop(); }
  }, { threshold: [0, .15] });
  observer.observe(group);
  window.addEventListener("resize", () => { stop(); played = false; play(); }, { signal: controller.signal });
  reduced.addEventListener("change", () => { stop(); played = false; play(); }, { signal: controller.signal });
  return () => { observer.disconnect(); controller.abort(); stop(); };
}
