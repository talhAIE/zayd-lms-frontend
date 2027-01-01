interface Story {
  quote: string;
  meta: string[];
  changed: string[];
  chartTitle: string;
  scores: number[];
}

const tick = '<span class="tick"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg></span>';

/** Keep the card stable at each screen width and animate the existing bars. */
export function mountStepStories(root: HTMLElement, stories: Record<string, Story>) {
  const card = root.querySelector<HTMLElement>(".story-card")!;
  const chart = card.querySelector<HTMLElement>(".story-chart")!;
  const stairs = card.querySelector<HTMLElement>(".score-stairs")!;
  let disposed = false;
  let frame = 0;
  let previousWidth = 0;
  let currentName: string | null = null;
  let countFrame = 0;
  let entered = false;
  let values = [0, 0, 0, 0];
  let progress = [0, 0, 0, 0];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  stairs.setAttribute("aria-hidden", "true");
  chart.setAttribute("role", "img");
  function paint() {
    values.forEach((score, index) => {
      const bar = stairs.children[index] as HTMLElement | undefined;
      if (!bar) return;
      bar.querySelector("b")!.textContent = String(Math.round(score));
      bar.style.setProperty("--step-bar-progress", String(progress[index]));
    });
  }
  function animateScores() {
    cancelAnimationFrame(countFrame);
    if (!currentName || disposed) return;
    const targets = stories[currentName].scores;
    const heights = targets.map(score => Math.max(0, (score - 40) / 60));
    if (reduced.matches) { values = [...targets]; progress = heights; paint(); return; }
    const from = [...values], fromProgress = [...progress];
    let start = 0;
    function tick(time: number) {
      if (!start) start = time;
      const t = Math.min(1, (time - start) / 1200);
      const ease = t * t * (3 - 2 * t);
      values = targets.map((score, i) => from[i] + (score - from[i]) * ease);
      progress = heights.map((height, i) => fromProgress[i] + (height - fromProgress[i]) * ease);
      paint();
      if (t < 1) countFrame = requestAnimationFrame(tick);
    }
    countFrame = requestAnimationFrame(tick);
  }
  const visibility = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && entries[0].intersectionRatio >= .15) {
      entered = true;
      visibility.disconnect();
      animateScores();
    }
  }, { threshold: [0, .15] });
  visibility.observe(chart);
  reduced.addEventListener("change", () => { if (reduced.matches) animateScores(); }, { signal: controller.signal });

  function fillCopy(target: HTMLElement, story: Story) {
    target.querySelector<HTMLElement>(".story-quote")!.innerHTML = story.quote;
    target.querySelector<HTMLElement>(".story-meta")!.innerHTML = story.meta.map(text => `<span>${text}</span>`).join("");
    target.querySelector<HTMLElement>(".story-changed")!.innerHTML = story.changed.map(text => `<li>${tick}${text}</li>`).join("");
    target.querySelector<HTMLElement>(".story-chart h3")!.textContent = story.chartTitle;
  }

  function measure() {
    if (disposed || !card.isConnected) return;
    const width = card.getBoundingClientRect().width;
    if (!width) return;
    // Measure all supplied stories offscreen, without changing the selected tab.
    const copy = card.cloneNode(true) as HTMLElement;
    copy.removeAttribute("id");
    copy.removeAttribute("role");
    copy.removeAttribute("aria-live");
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    copy.querySelectorAll("[id]").forEach(element => element.removeAttribute("id"));
    Object.assign(copy.style, {
      position: "fixed", top: "0", left: "0", visibility: "hidden", pointerEvents: "none",
      width: `${width}px`, height: "auto", minHeight: "0", maxHeight: "none",
    });
    const copyChart = copy.querySelector<HTMLElement>(".story-chart")!;
    copyChart.style.height = "auto";
    root.append(copy);
    let maxCardHeight = 0;
    let maxChartHeight = 0;
    for (const story of Object.values(stories)) {
      fillCopy(copy, story);
      maxChartHeight = Math.max(maxChartHeight, copyChart.getBoundingClientRect().height);
    }
    copyChart.style.height = `${Math.ceil(maxChartHeight)}px`;
    for (const story of Object.values(stories)) {
      fillCopy(copy, story);
      maxCardHeight = Math.max(maxCardHeight, copy.getBoundingClientRect().height);
    }
    copy.remove();
    card.style.setProperty("--step-story-height", `${Math.ceil(maxCardHeight)}px`);
    card.style.setProperty("--step-story-chart-height", `${Math.ceil(maxChartHeight)}px`);
  }

  function scheduleMeasure() {
    if (disposed) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  }

  const observer = new ResizeObserver(entries => {
    const width = entries[0].contentRect.width;
    if (Math.abs(width - previousWidth) > .5) {
      previousWidth = width;
      scheduleMeasure();
    }
  });
  observer.observe(card);
  void root.ownerDocument.fonts.ready.then(scheduleMeasure);

  return {
    show(name: string) {
      const story = stories[name];
      if (!story || currentName === name) return;
      const firstRender = currentName === null;
      currentName = name;
      fillCopy(card, story);
      if (stairs.children.length !== story.scores.length) {
        stairs.innerHTML = story.scores.map((_, index) => `<div class="score-step${index === 3 ? " final" : ""}"><b></b><span class="col"></span></div>`).join("");
      }
      paint();
      if (entered || reduced.matches) animateScores();
      chart.setAttribute("aria-label", `${story.chartTitle}: ${story.scores.join("، ")}`);
      if (firstRender) measure();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      visibility.disconnect();
      controller.abort();
      cancelAnimationFrame(countFrame);
      cancelAnimationFrame(frame);
    },
  };
}
