import { useEffect, useRef, type MouseEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import referenceTemplate from "./step-landing.html?raw";
import footerTemplate from "./step-footer.html?raw";
import comparisonTemplate from "./step-comparison.html?raw";
import zaydLogo from "@/assets/landing-page/logo.png";
import heroCharacter from "@/assets/step/zayd-point-down.png";
import explainCharacter from "@/assets/step/zayd-explain.png";
import guideCharacter from "@/assets/step/zayd-study-plan.png";
import celebrateCharacter from "@/assets/step/zayd-celebrate.png";
import { mountStepLanding } from "./step-landing-interactions";
import "./step-landing.css";
import "./step-branding.css";

const template = referenceTemplate
  .split("__STEP_FOOTER__").join(footerTemplate)
  .split("__STEP_COMPARISON__").join(comparisonTemplate)
  .split("__STEP_LOGO__").join(zaydLogo)
  .split("__STEP_WELCOME__").join(heroCharacter)
  .split("__STEP_TABLET__").join(explainCharacter)
  .split("__STEP_GUIDE__").join(guideCharacter)
  .split("__STEP_CELEBRATE__").join(celebrateCharacter);

function findSection(root: HTMLDivElement | null, hash: string) {
  if (!root || !hash) return null;
  try {
    return root.querySelector<HTMLElement>(`[id="${CSS.escape(decodeURIComponent(hash.slice(1)))}"]`);
  } catch {
    return null;
  }
}

function scrollToSection(target: HTMLElement, root: HTMLDivElement | null) {
  const headerHeight = root?.querySelector("header")?.getBoundingClientRect().height ?? 80;
  window.scrollTo({
    top: target.getBoundingClientRect().top + window.scrollY - headerHeight - 16,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

/** The supplied STEP design, kept independent of the LMS and main landing styles. */
export default function StepLandingPage() {
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { hash } = useLocation();

  useEffect(() => {
    if (!root.current) return;
    const previousTitle = document.title;
    const previousDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousContent = previousDescription?.content;
    const description = previousDescription ?? document.createElement("meta");
    description.name = "description";
    description.content = "واحة STEP من زيد: استعد لاختبار STEP بخطة واضحة، وتدريب على القواعد والقراءة والاستماع، ومدرّس ذكي يشرح لك الإجابة.";
    if (!previousDescription) document.head.append(description);
    document.title = "واحة STEP من زيد — استعد لاختبار STEP بخطة واضحة";
    const dispose = mountStepLanding(root.current);
    return () => {
      dispose();
      document.title = previousTitle;
      if (previousDescription) description.content = previousContent ?? "";
      else description.remove();
    };
  }, []);

  useEffect(() => {
    const target = findSection(root.current, hash);
    if (target) {
      scrollToSection(target, root.current);
    } else if (!hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [hash]);

  function handleNavigation(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download") || anchor.origin !== window.location.origin) return;
    const href = anchor.getAttribute("href") ?? "";
    if (href.startsWith("#")) {
      event.preventDefault();
      // A repeated in-page link should still return to its section after scrolling away.
      if (hash === href) {
        const target = findSection(root.current, href);
        if (target) scrollToSection(target, root.current);
      } else navigate(href, { replace: true });
    } else if (href.startsWith("/")) {
      event.preventDefault();
      navigate(anchor.pathname + anchor.search + anchor.hash);
    }
  }

  // This is the reviewed, bundled reference markup, never remote or user-entered HTML.
  return <div ref={root} className="step-landing" dir="rtl" lang="ar" onClick={handleNavigation} dangerouslySetInnerHTML={{ __html: template }} />;
}
