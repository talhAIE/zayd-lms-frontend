import type { SidebarLabel } from "./SidebarNavLink";

const artwork = {
  Dashboard: (<><rect className="tile-1 duotone" x="3" y="3" width="8" height="8" rx="2.4"/>
          <rect className="tile-2" x="13" y="3" width="8" height="8" rx="2.4"/>
          <rect className="tile-3" x="3" y="13" width="8" height="8" rx="2.4"/>
          <rect className="tile-4 duotone" x="13" y="13" width="8" height="8" rx="2.4"/></>),
  Courses: (<><path className="page-left duotone" d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a2 2 0 0 1 2 2v15.5a2 2 0 0 0-2-2H4.5A2.5 2.5 0 0 1 2 16V5.5Z"/>
          <path className="page-right duotone" d="M22 5.5A2.5 2.5 0 0 0 19.5 3H14a2 2 0 0 0-2 2v15.5a2 2 0 0 1 2-2h5.5A2.5 2.5 0 0 0 22 16V5.5Z"/>
          <path className="bookmark" d="M16 3v5l1.75-1.2L19.5 8V3"/></>),
  Achievements: (<><g className="trophy-body">
            <path className="duotone" d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/>
            <path d="M7 6H4.5a1.5 1.5 0 0 0-1.5 1.5v1A3.5 3.5 0 0 0 6.5 12H7"/>
            <path d="M17 6h2.5A1.5 1.5 0 0 1 21 7.5v1a3.5 3.5 0 0 1-3.5 3.5H17"/>
            <path d="M12 14v4"/>
            <path d="M8.5 21h7a1 1 0 0 0 .8-1.6l-.8-1.4h-7l-.8 1.4a1 1 0 0 0 .8 1.6Z"/>
          </g>
          <circle className="spark-1" cx="4" cy="4.2" r="1" fill="currentColor" stroke="none"/>
          <circle className="spark-2" cx="20.2" cy="3.8" r="1.1" fill="currentColor" stroke="none"/></>),
  Leaderboard: (<><rect className="bar-1 duotone" x="3" y="12" width="4.5" height="8" rx="1.5"/>
          <rect className="bar-2 duotone" x="9.75" y="7" width="4.5" height="13" rx="1.5"/>
          <rect className="bar-3 duotone" x="16.5" y="10" width="4.5" height="10" rx="1.5"/>
          <circle className="peak-dot" cx="12" cy="3.5" r="1.4" fill="currentColor" stroke="none"/></>),
  Support: (<><g className="headset-main">
            <path d="M4 13v-1a8 8 0 0 1 16 0v1"/>
            <rect className="duotone" x="3" y="12" width="3.8" height="6" rx="1.8"/>
            <rect className="duotone" x="17.2" y="12" width="3.8" height="6" rx="1.8"/>
            <path d="M19 18v1a3 3 0 0 1-3 3h-3"/>
          </g>
          <path className="sound-wave" d="M9.5 15.5c1.5 1.2 3.5 1.2 5 0"/></>),
};

export function StudentNavIcon({ label, animated }: { label: SidebarLabel; animated: boolean }) {
  return (
    <svg className={`zayd-nav-icon${animated ? ` anim-${label.toLowerCase()}` : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {artwork[label]}
    </svg>
  );
}
