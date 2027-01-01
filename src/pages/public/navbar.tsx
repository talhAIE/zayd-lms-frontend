import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import navLogoPng from "@/assets/landing-page/logo.png";
import "./navbar.css";
import "./step-landing-entry.css";
import "./navbar-reference.css";

function StepNavButton({ onClick }: { onClick?: () => void }) {
  return <Link to="/step" className="landing-nav__step-reference" onClick={onClick} aria-label="اكتشف واحة STEP">
    <svg className="landing-nav__sparkle" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.2L20.5 10l-6.4 1.8L12 18l-2.1-6.2L3.5 10l6.4-1.8L12 2zm7 13l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1 1-2.8z" /></svg>
    <span>واحة <bdi dir="ltr" lang="en">STEP</bdi></span><span className="landing-nav__new-tag">جديد</span>
  </Link>;
}

const navItems = [
  { name: "الرئيسية", href: "#home" },
  { name: "المنهج", href: "#curriculum" },
  { name: "الحياة اليومية", href: "#life" },
  { name: "للمدارس", href: "#schools" },
  { name: "الأسئلة الشائعة", href: "#faq" },
];

const focusStyle = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2681E9] focus-visible:ring-offset-4 focus-visible:ring-offset-[#EFF5FF]";

export default function Navbar() {
  const [activeItem, setActiveItem] = useState("الرئيسية");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenuOpen]);

  const handleScroll = (href: string, name: string) => {
    setActiveItem(name);
    setMobileMenuOpen(false);
    const target = document.querySelector(href);
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant" : "smooth";
    if (href === "#home") {
      window.scrollTo({ top: 0, behavior });
    } else if (target) {
      window.scrollTo({
        top: target.getBoundingClientRect().top + window.scrollY - (document.querySelector(".landing-nav")?.getBoundingClientRect().height ?? 70) - 16,
        behavior,
      });
    }
  };

  return (
    <header className="landing-nav sticky top-0 z-50 w-full bg-[#EFF5FF] font-ibm-plex" dir="rtl">
      <div className="landing-nav__shell mx-auto flex h-[86px] w-full max-w-[1180px] items-center justify-between gap-5 px-6 max-[360px]:gap-2 max-[360px]:px-3 sm:px-[60px] lg:px-6">
        <a
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            handleScroll("#home", "الرئيسية");
          }}
          className={`shrink-0 rounded-sm ${focusStyle}`}
        >
          <img src={navLogoPng} alt="زيد — الرئيسية" className="h-[56px] w-[45px] object-contain" />
        </a>

        <nav aria-label="التنقل الرئيسي" className="landing-nav__desktop hidden items-center gap-5 min-[1120px]:flex">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={activeItem === item.name ? "location" : undefined}
              onClick={(event) => {
                event.preventDefault();
                handleScroll(item.href, item.name);
              }}
              className={`landing-nav__link whitespace-nowrap rounded-sm py-2 text-[13px] leading-5 transition-colors ${focusStyle} ${
                activeItem === item.name
                  ? "font-bold text-[#5999ED]"
                  : "font-medium text-[#414141] hover:text-[#5999ED]"
              }`}
            >
              {item.name}
            </a>
          ))}
        </nav>

        <div className="landing-nav__actions flex items-center gap-1">
          <div className="landing-nav__step-action"><StepNavButton /></div>
          <a
            href="#pricing"
            onClick={(event) => {
              event.preventDefault();
              handleScroll("#pricing", "الأسعار");
            }}
            className={`landing-nav__action inline-flex h-[30px] min-w-[68px] items-center justify-center rounded-full bg-[#50CFC4] px-4 text-[12px] font-medium text-white transition-colors hover:bg-[#38BEB3] ${focusStyle}`}
          >
            الأسعار
          </a>
          <Link
            to="/login"
            className={`landing-nav__action inline-flex h-[30px] min-w-[96px] items-center justify-center rounded-full bg-[#5999ED] px-5 text-[12px] font-bold text-white transition-colors hover:bg-[#4085DD] ${focusStyle}`}
          >
            جرب زيد
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "إغلاق القائمة" : "فتح القائمة"}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-navigation"
            className={`landing-nav__toggle mr-2 flex h-9 w-9 items-center justify-center rounded-full text-[#414141] hover:bg-[#DFEAFC] min-[1120px]:hidden ${focusStyle}`}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="landing-mobile-navigation"
          aria-label="التنقل على الهاتف"
          className="landing-nav__mobile absolute inset-x-0 top-full flex flex-col gap-1 border-t border-[#DFEAFC] bg-[#EFF5FF] px-6 py-4 shadow-sm min-[1120px]:hidden"
        >
          <StepNavButton onClick={() => setMobileMenuOpen(false)} />
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={activeItem === item.name ? "location" : undefined}
              onClick={(event) => {
                event.preventDefault();
                handleScroll(item.href, item.name);
              }}
              className={`rounded-lg px-3 py-3 text-[14px] ${focusStyle} ${
                activeItem === item.name ? "font-bold text-[#5999ED]" : "text-[#414141] hover:bg-[#DFEAFC]"
              }`}
            >
              {item.name}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
