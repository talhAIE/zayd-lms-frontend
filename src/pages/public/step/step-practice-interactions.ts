interface QuestionPreview { kind: string; passage: string; question: string; options: string[]; hint: string }
type StudyPlan = [string, string, string[]];

/** Responsive fixed panels and motion without delaying answer or tab actions. */
export function mountStepPractice(root: HTMLElement, _questions: Record<string, QuestionPreview>, plans: Record<string, StudyPlan>) {
  const lab = root.querySelector<HTMLElement>(".lab-card")!;
  const planner = root.querySelector<HTMLElement>(".planner")!;
  const result = planner.querySelector<HTMLElement>(".plan-result")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const animations = new Map<HTMLElement, Animation>();
  let disposed = false;
  let frame = 0;
  let labSignature = "";
  let planSignature = "";
  const widths = new WeakMap<Element, number>();
  let previousLabHeight = 0;
  function decorateWaiting() {
    const icon = lab.querySelector<HTMLElement>(".lab-feedback:not(.filled) .waiting-ic");
    if (!icon) return;
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg class="step-coach-art" viewBox="0 0 160 120" fill="none" stroke="#20594a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="80" cy="72" rx="65" ry="39" fill="#c9efd8" stroke="none"/><g class="step-coach-chat"><path d="M24 59h31a16 16 0 0 1 16 16v11a15 15 0 0 1-15 15H37l-13 10v-13A16 16 0 0 1 9 82v-7a16 16 0 0 1 15-16Z" fill="#e7f8ee"/><g fill="#20594a" stroke="none"><circle cx="29" cy="79" r="3"/><circle cx="41" cy="79" r="3"/><circle cx="53" cy="79" r="3"/></g></g><g class="step-coach-bulb"><path d="M77 21h35a20 20 0 0 1 20 20v22a17 17 0 0 1-15 17v13l-16-12H79a20 20 0 0 1-20-20V41a20 20 0 0 1 18-20Z" fill="#e9f7d0"/><path d="M88 65h15m-13 5h11m-6-39a12 12 0 0 0-8 21c3 2 3 5 3 8h11c0-3 0-6 3-8a12 12 0 0 0-9-21Z" fill="#f7df7b"/><path d="M95 23v-5m-21 15-4-3m43 3 4-3"/></g><g class="step-coach-sparkles" stroke="#14735e"><path d="m42 16 2 5 5 2-5 2-2 5-2-5-5-2 5-2Zm60 81 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></g></svg>';
  }
  function resizeLab() {
    animations.get(lab)?.cancel();
    const target = lab.getBoundingClientRect().height;
    if (previousLabHeight && Math.abs(previousLabHeight - target) > 1) animate(lab, [{ height: `${previousLabHeight}px` }, { height: `${target}px` }], 500);
  }

  function animate(element: HTMLElement, frames: Keyframe[], duration = 320) {
    animations.get(element)?.cancel();
    animations.delete(element);
    if (disposed || motion.matches) return;
    const animation = element.animate(frames, { duration, easing: "cubic-bezier(.22, 1, .36, 1)" });
    animations.set(element, animation);
    animation.onfinish = () => { if (animations.get(element) === animation) animations.delete(element); };
  }
  function reveal(element: HTMLElement) {
    animate(element, [{ opacity: .35, transform: "translateY(7px)" }, { opacity: 1, transform: "translateY(0)" }]);
  }
  function measurementCopy(element: HTMLElement) {
    const copy = element.cloneNode(true) as HTMLElement;
    copy.removeAttribute("role");
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    copy.querySelectorAll("[aria-live]").forEach(node => node.removeAttribute("aria-live"));
    Object.assign(copy.style, { position: "fixed", left: "0", top: "0", visibility: "hidden", pointerEvents: "none", width: `${element.getBoundingClientRect().width}px`, height: "auto", minHeight: "0", maxHeight: "none" });
    root.append(copy);
    return copy;
  }
  function fillPlan(target: HTMLElement, plan: StudyPlan) {
    target.querySelector("#planTitle")!.textContent = plan[0];
    target.querySelector("#planText")!.textContent = plan[1];
    target.querySelector("#planList")!.innerHTML = plan[2].map(text => `<li><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2"><path d="M4 12.5l5 5L20 6.5"/></svg>${text}</li>`).join("");
  }
  function measurePlanner() {
    const copy = measurementCopy(planner);
    const copyResult = copy.querySelector<HTMLElement>(".plan-result")!;
    copyResult.style.height = "auto";
    let resultHeight = 0;
    let panelHeight = 0;
    for (const plan of Object.values(plans)) {
      fillPlan(copy, plan);
      resultHeight = Math.max(resultHeight, copyResult.getBoundingClientRect().height);
    }
    copyResult.style.height = `${Math.ceil(resultHeight)}px`;
    for (const plan of Object.values(plans)) {
      fillPlan(copy, plan);
      panelHeight = Math.max(panelHeight, copy.getBoundingClientRect().height);
    }
    copy.remove();
    planner.style.setProperty("--step-planner-height", `${Math.ceil(panelHeight)}px`);
    planner.style.setProperty("--step-plan-result-height", `${Math.ceil(resultHeight)}px`);
  }
  function measure() {
    if (disposed || !root.isConnected) return;

    measurePlanner();
  }
  function scheduleMeasure() {
    if (disposed) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  }
  const observer = new ResizeObserver(entries => {
    if (entries.some(entry => {
      const before = widths.get(entry.target);
      widths.set(entry.target, entry.contentRect.width);
      return before === undefined || Math.abs(before - entry.contentRect.width) > .5;
    })) scheduleMeasure();
  });
  observer.observe(lab);
  observer.observe(planner);
  void root.ownerDocument.fonts.ready.then(scheduleMeasure);
  root.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest(".lab-tab, .lab-option, #labNext, #hintBtn, #playBtn")) previousLabHeight = lab.getBoundingClientRect().height;
  }, { capture: true, signal: controller.signal });
  root.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(".hero .option")) reveal(root.querySelector<HTMLElement>("#feedback")!);
    if (target?.closest(".chip")) reveal(root.querySelector<HTMLElement>("#chipAnswer")!);
    if (target?.closest(".hint-btn")) reveal(root.querySelector<HTMLElement>("#hintBox")!);
    if (target?.closest(".lab-tab, .lab-option, #labNext, #hintBtn, #playBtn")) resizeLab();
  }, { signal: controller.signal });
  function stopAnimations() { animations.forEach(animation => animation.cancel()); animations.clear(); }
  motion.addEventListener("change", stopAnimations, { signal: controller.signal });
  decorateWaiting();
  measure();

  return {
    updateLab() {
      decorateWaiting();
      const question = lab.querySelector<HTMLElement>(".lab-q")!;
      const feedback = lab.querySelector<HTMLElement>(".lab-feedback")!;
      const signature = question.querySelector(".q-kind")!.textContent + feedback.textContent;
      if (signature === labSignature) return;
      labSignature = signature;
      reveal(question);
      reveal(feedback);
      feedback.scrollTop = 0;
      feedback.tabIndex = 0;
      feedback.setAttribute("aria-label", "شرح الإجابة — مرّر لقراءة الشرح كاملًا");
      lab.querySelectorAll<HTMLElement>(".lab-option.correct, .lab-option.wrong").forEach(option => animate(option, [{ backgroundColor: "#ffffff", transform: "scale(.985)" }, { backgroundColor: getComputedStyle(option).backgroundColor, transform: "scale(1)" }], 360));
    },
    updatePlan() {
      const signature = result.textContent ?? "";
      if (signature === planSignature) return;
      planSignature = signature;
      result.querySelectorAll<HTMLElement>("h4, #planText, ul").forEach(reveal);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
      stopAnimations();
    },
  };
}
