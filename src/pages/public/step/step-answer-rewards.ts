/** Small, silent celebrations; no points or progress changes. */
export function mountStepAnswerRewards(root: HTMLElement) {
  const controller = new AbortController();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const effects = new Set<Animation>();
  const bursts = new Set<HTMLElement>();
  function celebrate(button: HTMLElement, card: HTMLElement) {
    if (reduced.matches) return;
    const glow = button.animate([
      { boxShadow: "0 0 0 0 #a9db7e00" },
      { boxShadow: "0 0 0 5px #a9db7e55, 0 0 20px #dcf3a660", offset: .4 },
      { boxShadow: "0 0 0 0 #a9db7e00" },
    ], { duration: 750, easing: "ease-out" });
    effects.add(glow);
    glow.onfinish = () => effects.delete(glow);
    const burst = document.createElement("span");
    burst.className = "step-answer-burst";
    burst.setAttribute("aria-hidden", "true");
    const bounds = button.getBoundingClientRect();
    const parent = card.getBoundingClientRect();
    burst.style.left = `${bounds.left - parent.left + bounds.width / 2}px`;
    burst.style.top = `${bounds.top - parent.top + bounds.height / 2}px`;
    card.append(burst);
    bursts.add(burst);
    for (let i = 0; i < 12; i++) {
      const particle = document.createElement("i");
      particle.style.background = ["#dcf3a6", "#ffc46b", "#74c69d", "#fff5c2"][i % 4];
      burst.append(particle);
      const angle = Math.PI * (1.05 + i / 12 * .9);
      const dx = Math.cos(angle) * (54 + i % 3 * 17);
      const dy = Math.sin(angle) * 78;
      const animation = particle.animate([
        { opacity: 0, transform: "translate(0, 0) scale(.5)" },
        { opacity: 1, transform: `translate(${dx * .65}px, ${dy}px) rotate(${i * 35}deg)`, offset: .35 },
        { opacity: 0, transform: `translate(${dx}px, ${dy + 65}px) rotate(${i * 65}deg) scale(.7)` },
      ], { duration: 750 + i % 3 * 70, easing: "cubic-bezier(.15, .7, .3, 1)" });
      effects.add(animation);
      animation.onfinish = () => { effects.delete(animation); particle.remove(); if (!burst.childElementCount) { burst.remove(); bursts.delete(burst); } };
    }
  }
  root.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    const hero = target?.closest<HTMLElement>(".hero .option");
    if (hero?.dataset.opt === "c" && root.querySelector("#feedback.show.ok")) celebrate(hero, root.querySelector<HTMLElement>(".tutor-card")!);
    const option = target?.closest<HTMLElement>(".lab-option");
    const correct = root.querySelector<HTMLElement>(".lab-option.correct");
    if (option && correct && option.querySelector(".letter")?.textContent === correct.querySelector(".letter")?.textContent && root.querySelector(".lab-feedback.filled:not(.miss)")) celebrate(correct, root.querySelector<HTMLElement>(".lab-card")!);
  }, { signal: controller.signal });
  function stop() { effects.forEach(effect => effect.cancel()); effects.clear(); bursts.forEach(burst => burst.remove()); bursts.clear(); }
  reduced.addEventListener("change", stop, { signal: controller.signal });
  return () => { controller.abort(); stop(); };
}
