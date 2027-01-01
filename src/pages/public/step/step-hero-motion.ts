/** Replayed character entrances and interruptible tutor answer expansion. */
export function mountStepHeroMotion(root: HTMLElement) {
  const controller = new AbortController();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const characters = Array.from(root.querySelectorAll<HTMLImageElement>(".step-character img"));
  const visible = new Set<HTMLImageElement>();
  const ready = new Set<HTMLImageElement>();
  const played = new Set<HTMLImageElement>();
  const animations = new Map<HTMLImageElement, Animation>();
  const card = root.querySelector<HTMLElement>(".tutor-card")!;
  let disposed = false;
  let previousHeight = 0;
  let expansion: Animation | null = null;

  function enter(image: HTMLImageElement) {
    if (disposed || reduced.matches || !visible.has(image) || !ready.has(image) || played.has(image)) return;
    played.add(image);
    animations.get(image)?.cancel();
    const shadow = getComputedStyle(image).filter;
    animations.set(image, image.animate([
      { opacity: .2, filter: `blur(12px) ${shadow === "none" ? "" : shadow}`, translate: "-26px 10px" },
      { opacity: 1, filter: `blur(0px) ${shadow === "none" ? "" : shadow}`, translate: "0 0" },
    ], { duration: 1600, easing: "cubic-bezier(.22, 1, .36, 1)" }));
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const image = entry.target.querySelector<HTMLImageElement>("img")!;
      if (entry.isIntersecting && entry.intersectionRatio >= .15) {
        visible.add(image);
        enter(image);
      } else if (!entry.isIntersecting) {
        visible.delete(image);
        played.delete(image);
        animations.get(image)?.cancel();
      }
    }
  }, { threshold: [0, .15] });
  characters.forEach(image => {
    observer.observe(image.parentElement!);
    void image.decode().then(() => { ready.add(image); enter(image); }).catch(() => { /* Keep the original image fallback. */ });
  });
  function isAnswer(event: Event) {
    return event.target instanceof Element && !!event.target.closest(".tutor-card .option, .tutor-card .chip");
  }
  root.addEventListener("click", event => {
    if (isAnswer(event)) previousHeight = card.getBoundingClientRect().height;
  }, { capture: true, signal: controller.signal });
  root.addEventListener("click", event => {
    if (!isAnswer(event) || reduced.matches) return;
    expansion?.cancel();
    const targetHeight = card.getBoundingClientRect().height;
    if (Math.abs(targetHeight - previousHeight) < 1) return;
    card.style.overflow = "hidden";
    const animation = card.animate([{ height: `${previousHeight}px` }, { height: `${targetHeight}px` }], { duration: 460, easing: "cubic-bezier(.22, 1, .36, 1)" });
    expansion = animation;
    animation.onfinish = () => { if (expansion === animation) { expansion = null; card.style.overflow = ""; } };
  }, { signal: controller.signal });
  function stop() {
    animations.forEach(animation => animation.cancel());
    animations.clear();
    expansion?.cancel();
    expansion = null;
    card.style.overflow = "";
  }
  reduced.addEventListener("change", stop, { signal: controller.signal });
  return () => { disposed = true; observer.disconnect(); controller.abort(); stop(); };
}
