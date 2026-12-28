import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import Logo from "@/assets/zayd-logo.png";
import type { SidebarLabel } from "./SidebarNavLink";
import { StudentNavIcon } from "./StudentNavIcon";
import "./student-sidebar.css";

type Item = { path: string; label: SidebarLabel };

interface Props {
  items: Item[];
  isActive: (path: string) => boolean;
  collapsed: boolean;
  onToggle: () => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

export function StudentNavigation({
  items, isActive, collapsed, onToggle, drawerOpen, onCloseDrawer,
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

  const activeSidebarIndex = items.findIndex(({ path }) => isActive(path));

  const links = (surface: "rail" | "drawer" | "dock") => items.map(({ path, label }, index) => {
    const itemReplay = replays[label] ?? 0;
    const railSequence = surface === "rail" ? railReplay : 0;
    const dockLabel = label === "Achievements" ? "Awards" : label === "Leaderboard" ? "Ranks" : label;
    return (
      <Link
        key={path}
        to={path}
        id={surface === "rail" ? `sidebar-${label.toLowerCase()}` : undefined}
        className={surface === "rail" ? "student-sidebar__link" : "student-nav__link"}
        aria-label={label}
        aria-current={isActive(path) ? "page" : undefined}
        title={surface === "rail" && collapsed ? label : undefined}
        style={surface === "rail" ? { "--icon-stagger": `${index * 55}ms` } as CSSProperties : undefined}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") replay(label); }}
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          replay(label);
          if (surface === "drawer") onCloseDrawer();
        }}
      >
        <StudentNavIcon key={`${itemReplay}-${railSequence}`} label={label} animated={itemReplay > 0 || railSequence > 0} />
        <span className={surface === "rail" ? "student-sidebar__label" : "student-nav__label"}>{surface === "dock" ? dockLabel : label}</span>
      </Link>
    );
  });

  return (
    <>
      <nav className="student-sidebar" aria-label="Student navigation">
        <div className="student-sidebar__header">
          <Link to="/student/dashboard" className="student-sidebar__home" tabIndex={collapsed ? -1 : undefined} aria-hidden={collapsed || undefined}>
            <img src={Logo} alt="Zayd dashboard" />
          </Link>
          <button
            type="button"
            className="student-sidebar__toggle"
            onClick={() => { setRailReplay((count) => count + 1); onToggle(); }}
            aria-label={collapsed ? "Open sidebar" : "Close sidebar"}
            aria-expanded={!collapsed}
            aria-controls="student-sidebar-links"
          >
            <img className="student-sidebar__toggle-logo" src={Logo} alt="" />
            <svg className="student-sidebar__toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M8 4v16" />
              <path d={collapsed ? "m13 9 3 3-3 3" : "m16 9-3 3 3 3"} />
            </svg>
            <span className="student-sidebar__tooltip" aria-hidden="true">
              {collapsed ? "Open sidebar" : "Close sidebar"}
            </span>
          </button>
        </div>
        <div className="student-sidebar__scroll">
          <div id="student-sidebar-links" className="student-sidebar__links">
            <div
              aria-hidden="true"
              className="student-sidebar__selection"
              style={{
                opacity: activeSidebarIndex === -1 ? 0 : undefined,
                transform: `translateY(calc(${Math.max(0, activeSidebarIndex)} * var(--sidebar-row-height)))`,
              }}
            />
            {links("rail")}
          </div>
        </div>
      </nav>
      <nav className="student-nav__dock" aria-label="Student quick navigation">{links("dock")}</nav>
      <div className="student-nav__backdrop" data-open={drawerOpen} aria-hidden="true" onClick={onCloseDrawer} />
      <aside id="student-mobile-drawer" role="dialog" aria-modal={drawerOpen || undefined} aria-label="Student menu" className="student-nav__drawer" data-open={drawerOpen} aria-hidden={!drawerOpen}>
        <div className="student-nav__header">
          <Link to="/student/dashboard" aria-label="Zayd dashboard" onClick={onCloseDrawer}><img className="student-nav__drawer-logo" src={Logo} alt="" /></Link>
          <button ref={closeButton} type="button" className="student-nav__control" aria-label="Close drawer" onClick={onCloseDrawer}><X aria-hidden="true" /></button>
        </div>
        <nav className="student-nav__links" aria-label="Student menu">{links("drawer")}</nav>
      </aside>
    </>
  );
}
