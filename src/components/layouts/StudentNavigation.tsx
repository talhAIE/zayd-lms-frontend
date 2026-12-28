import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Moon, Sun, X } from "lucide-react";
import Logo from "@/assets/zayd-logo.png";
import type { SidebarLabel } from "./SidebarNavLink";
import { StudentNavIcon } from "./StudentNavIcon";
import "./student-sidebar.css";

type Item = { path: string; label: SidebarLabel };
export type StudentNavigationTheme = "light" | "dark";

interface Props {
  items: Item[];
  isActive: (path: string) => boolean;
  collapsed: boolean;
  onToggle: () => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  theme: StudentNavigationTheme;
  onToggleTheme: () => void;
  studentName: string;
}

export function StudentNavigation({
  items, isActive, collapsed, onToggle, drawerOpen, onCloseDrawer, theme, onToggleTheme, studentName,
}: Props) {
  const [replays, setReplays] = useState<Partial<Record<SidebarLabel, number>>>({});
  const [railReplay, setRailReplay] = useState(0);
  const closeButton = useRef<HTMLButtonElement>(null);
  const closeDrawer = useRef(onCloseDrawer);
  closeDrawer.current = onCloseDrawer;

  useEffect(() => {
    if (!drawerOpen) return;
    const previousFocus = document.activeElement;
    closeButton.current?.focus();
    const drawer = closeButton.current?.closest("aside");
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDrawer.current();
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const controls = drawer.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      const first = controls[0];
      const last = controls[controls.length - 1];
      const current = document.activeElement;
      if (!drawer.contains(current) || (event.shiftKey ? current === first : current === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [drawerOpen]);

  const replay = (label: SidebarLabel) => {
    setReplays((current) => ({ ...current, [label]: (current[label] ?? 0) + 1 }));
  };

  const initials = studentName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const brand = (subtitle: string) => (
    <Link to="/student/dashboard" className="student-nav__brand" aria-label="Zayd dashboard" onClick={onCloseDrawer}>
      <span className="student-nav__logo"><img src={Logo} alt="" /></span>
      <span className="student-nav__brand-text"><strong>ZAYD</strong><small>{subtitle}</small></span>
    </Link>
  );
  const footer = () => (
    <div className="student-nav__footer">
      <div className="student-nav__profile" title={studentName}>
        <span className="student-nav__avatar" aria-hidden="true">{initials}</span>
        <span className="student-nav__profile-name">{studentName}</span>
      </div>
      <button className="student-nav__control" type="button" onClick={onToggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
        {theme === "dark" ? <Moon key="dark" className="student-nav__theme-icon" aria-hidden="true" /> : <Sun key="light" className="student-nav__theme-icon" aria-hidden="true" />}
      </button>
    </div>
  );
  const links = (surface: "rail" | "drawer" | "dock") => items.map(({ path, label }, index) => {
    const itemReplay = replays[label] ?? 0;
    const railSequence = surface === "rail" ? railReplay : 0;
    const dockLabel = label === "Achievements" ? "Awards" : label === "Leaderboard" ? "Ranks" : label;
    return (
      <Link
        key={path}
        to={path}
        id={surface === "rail" ? `sidebar-${label.toLowerCase()}` : undefined}
        className="student-nav__link"
        aria-label={label}
        aria-current={isActive(path) ? "page" : undefined}
        data-tooltip={surface === "rail" && collapsed ? label : undefined}
        style={surface === "rail" ? { "--icon-stagger": `${index * 55}ms` } as CSSProperties : undefined}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") replay(label); }}
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          replay(label);
          if (surface === "drawer") onCloseDrawer();
        }}
      >
        <StudentNavIcon key={`${itemReplay}-${railSequence}`} label={label} animated={itemReplay > 0 || railSequence > 0} />
        <span className="student-nav__label">{surface === "dock" ? dockLabel : label}</span>
      </Link>
    );
  });

  return (
    <>
      <aside className="student-nav__rail">
        <div className="student-nav__header">
          {brand("AI Learning")}
          <button type="button" className="student-nav__control student-nav__collapse" aria-expanded={!collapsed} aria-controls="student-sidebar-links" aria-label={collapsed ? "Open sidebar" : "Close sidebar"} onClick={() => { setRailReplay((count) => count + 1); onToggle(); }}>
            <ChevronLeft aria-hidden="true" />
          </button>
        </div>
        <span className="student-nav__section-label">Workspace</span>
        <nav id="student-sidebar-links" className="student-nav__links" aria-label="Student navigation">{links("rail")}</nav>
        {footer()}
      </aside>
      <nav className="student-nav__dock" aria-label="Student quick navigation">{links("dock")}</nav>
      <div className="student-nav__backdrop" data-open={drawerOpen} aria-hidden="true" onClick={onCloseDrawer} />
      <aside id="student-mobile-drawer" role="dialog" aria-modal={drawerOpen || undefined} aria-label="Student menu" className="student-nav__drawer" data-open={drawerOpen} aria-hidden={!drawerOpen}>
        <div className="student-nav__header">
          {brand("Student Portal")}
          <button ref={closeButton} type="button" className="student-nav__control" aria-label="Close drawer" onClick={onCloseDrawer}><X aria-hidden="true" /></button>
        </div>
        <nav className="student-nav__links" aria-label="Student menu">{links("drawer")}</nav>
        {footer()}
      </aside>
    </>
  );
}
