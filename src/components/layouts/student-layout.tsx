import { ReactNode, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
// import { useAppSelector } from '@/redux/hooks';
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

import { Menu, ChevronLeft } from "lucide-react";
// import { ThemeToggle } from '@/components/theme-toggle';
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { logout } from "@/redux/slices/authSlice";
import apiClient from "@/config/ApiConfig";
import { toast } from "sonner";
import StudentReportModal from "../ui/StudentReportModal";
import type { SidebarLabel } from "./SidebarNavLink";
import { sparkScienceBackTarget } from "@/utils/sparkScienceNavigation";

import { StudentNavigation, type StudentNavigationTheme } from "./StudentNavigation";

interface StudentLayoutProps {
  children: ReactNode;
}

export function StudentLayout({ children }: StudentLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [navigationTheme, setNavigationTheme] = useState<StudentNavigationTheme>(() => {
    try { return localStorage.getItem("zayd.student.navigationTheme") === "light" ? "light" : "dark"; }
    catch { return "dark"; }
  });
  useEffect(() => {
    try { localStorage.setItem("zayd.student.navigationTheme", navigationTheme); }
    catch { /* Theme selection still works without storage. */ }
  }, [navigationTheme]);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(() => {
    try { return sessionStorage.getItem("zayd.sidebar.collapsed") === "true"; }
    catch { return false; }
  });
  useEffect(() => {
    try { sessionStorage.setItem("zayd.sidebar.collapsed", String(isDesktopCollapsed)); }
    catch { /* The sidebar still works when browser storage is unavailable. */ }
  }, [isDesktopCollapsed]);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const location = useLocation();
  const isPrimaryRoute = location.pathname === '/student/primary' || location.pathname.startsWith('/student/primary/');
  const isNafsRoute = location.pathname === '/student/nafs' || location.pathname.startsWith('/student/nafs/');
  const isStepRoute = location.pathname === '/student/step' || location.pathname.startsWith('/student/step/');
  const isScienceRoute = location.pathname === '/student/science' || location.pathname.startsWith('/student/science/');
  const isAvatarRoute = location.pathname === '/student/3d-avatar' || location.pathname.startsWith('/student/3d-avatar/');
  const isAvatarActivity = /^\/student\/3d-avatar\/(reading|listening|roleplay)\/[^/]+$/.test(location.pathname);
  const isScienceActivity = isScienceRoute && location.pathname.includes('/activities/');
  const isSparkScienceActivity = location.pathname.startsWith('/student/science/spark-science/') && isScienceActivity;
  const previousSidebar = useRef(false);
  useEffect(() => {
    if (!isScienceActivity || isSparkScienceActivity) return;
    previousSidebar.current = isDesktopCollapsed;
    setIsDesktopCollapsed(true);
    return () => setIsDesktopCollapsed(previousSidebar.current);
    // Keep Spark Science's sidebar open; retain the older Science viewer behavior.
    // Restore their prior preference on leaving; toggling is not a route change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScienceActivity, isSparkScienceActivity]);
  const navigate = useNavigate();
  const scienceBackTarget = sparkScienceBackTarget(location.pathname, location.search);
  const handleBack = () => {
    if (isPrimaryRoute || isNafsRoute || isStepRoute) {
      navigate('/student/courses');
      return;
    }
    if (isAvatarRoute) {
      navigate(location.pathname === '/student/3d-avatar' ? '/student/courses' :
        /^\/student\/3d-avatar\/(reading|listening|roleplay)$/.test(location.pathname) ? '/student/3d-avatar' :
          location.pathname.startsWith('/student/3d-avatar/roleplay/') ? '/student/3d-avatar/roleplay' : location.pathname.startsWith('/student/3d-avatar/listening/') ? '/student/3d-avatar/listening' : '/student/3d-avatar/reading');
      return;
    }
    if (scienceBackTarget) navigate(scienceBackTarget);
    else navigate(-1);
  };
  const dispatch = useAppDispatch();

  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const { data: studentProfileData } = useAppSelector(
    (state) => state.studentProfile,
  );

  const pathSegments = location.pathname.split("/").filter(Boolean);
  const lastSegment = pathSegments[pathSegments.length - 1] || "";

  const decodeAndFormatTitle = (text: string) => {
    return decodeURIComponent(text) // Decode %20 etc.
      .replace(/[-_]+/g, " ") // Replace dashes and underscores with space
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()) // Capitalize each word
      .join(" ");
  };

  let formattedTitle;
  if (isStepRoute) {
    formattedTitle = 'STEP';
  } else if (isNafsRoute) {
    formattedTitle = 'NAFS';
  } else if (isAvatarRoute) {
    formattedTitle = location.pathname === '/student/3d-avatar' ? '3D Avatar Mode' : location.pathname.includes('/roleplay') ? '3D Roleplay' : location.pathname.includes('/listening') ? '3D Listening' : '3D Reading';
  } else if (isScienceRoute) {
    formattedTitle = 'Science';
  } else if (isPrimaryRoute) {
    formattedTitle = 'Primary';
  } else if (location.pathname.startsWith("/teacher/student-profile/")) {
    formattedTitle = "Student Profile";
  } else if (location.pathname.includes("/lessons/")) {
    formattedTitle = "Lessons";
  } else if (location.pathname.includes("/units/") || location.pathname.match(/\/courses\/[^/]+$/)) {
    formattedTitle = "Units";
  } else if (location.pathname.endsWith("/courses")) {
    formattedTitle = "Courses";
  } else if (location.pathname.includes("/chapter/")) {
    const segments = location.pathname.split("/");
    const chapterIndex = segments.indexOf("chapter");
    if (chapterIndex > 0) {
      formattedTitle = decodeAndFormatTitle(segments[chapterIndex - 1]);
    } else {
      formattedTitle = decodeAndFormatTitle(lastSegment).split(":")[0];
    }
  } else {
    formattedTitle = decodeAndFormatTitle(lastSegment).split(":")[0];
  }

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role !== "student") {
      navigate("/home", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    if (user?.role !== "student" || isScienceRoute || isAvatarRoute || isPrimaryRoute || isNafsRoute || isStepRoute) return;

    let intervalId: number | undefined;
    let sessionBootstrapInFlight = false;
    const controller = new AbortController();

    const sendHeartbeat = async () => {
      if (controller.signal.aborted || document.visibilityState !== "visible" || !navigator.onLine) return;

      let sessionId = localStorage.getItem("engagementSessionId");
      const createdAt = Number(localStorage.getItem("engagementSessionCreatedAt"));
      // Server sessions last 12 hours. Renew before expiry, including sessions
      // stored by older client versions without a creation timestamp.
      if (sessionId && (!createdAt || Date.now() - createdAt >= 11 * 60 * 60 * 1000)) {
        sessionId = null;
        localStorage.removeItem("engagementSessionId");
        localStorage.removeItem("engagementSessionCreatedAt");
      }
      if (!sessionId) {
        if (sessionBootstrapInFlight) return;
        sessionBootstrapInFlight = true;
        try {
          const response = await apiClient.post("/engagement/session", undefined, { signal: controller.signal });
          if (controller.signal.aborted) return;
          sessionId = response.data?.data?.sessionId;
          if (typeof sessionId === "string") {
            localStorage.setItem("engagementSessionId", sessionId);
            localStorage.setItem("engagementSessionCreatedAt", Date.now().toString());
          }
        } catch {
          return;
        } finally {
          sessionBootstrapInFlight = false;
        }
      }
      if (!sessionId || controller.signal.aborted) return;

      const bucketStartedAt = new Date(
        Math.floor(Date.now() / 60_000) * 60_000,
      ).toISOString();

      try {
        await apiClient.post("/engagement/heartbeat", {
          sessionId,
          bucketStartedAt,
          source: "learning",
        }, { signal: controller.signal });
      } catch {
        // Engagement analytics must never interrupt a learner's lesson. The
        // backend deduplicates minute buckets, so the next scheduled attempt
        // can safely retry after a transient network failure.
      }
    };

    const stop = () => {
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
        intervalId = undefined;
      }
    };

    const start = () => {
      stop();
      // Wait a full active minute before accounting for it. This prevents a
      // page that is opened and immediately closed from being credited.
      intervalId = window.setInterval(() => void sendHeartbeat(), 60_000);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") start();
      else stop();
    };

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      controller.abort();
      stop();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user?.id, user?.role, isScienceRoute, isAvatarRoute, isPrimaryRoute, isNafsRoute, isStepRoute]);

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(`${path}/`) || (path === "/student/courses" && (isScienceRoute || isAvatarRoute || isPrimaryRoute || isNafsRoute || isStepRoute));
  };

  const handleLogout = async () => {
    await dispatch(logout());
    toast.success("Logged out successfully");
    navigate("/login");
  };

  // const handleViewReport = () => {
  //   setIsReportModalOpen(true);
  // };

  const handleCloseReportModal = () => {
    setIsReportModalOpen(false);
  };

  const sidebarItems: { path: string; label: SidebarLabel }[] = [
    { path: "/student/dashboard", label: "Dashboard" },
    {
      path: "/student/courses",
      label: "Courses",
    },
    {
      path: "/student/achievements",
      label: "Achievements",
    },
    {
      path: "/student/leaderboard",
      label: "Leaderboard",
    },
    { path: "/student/support", label: "Support" },
  ];

  const studentName = [user?.firstName, user?.lastName].filter(Boolean).join(" ")
    || user?.name || user?.username || "Student";

  return (
    <div className="student-layout flex min-h-screen bg-background" data-sidebar-collapsed={isDesktopCollapsed} data-navigation-theme={navigationTheme}>
      <StudentNavigation
        items={sidebarItems}
        isActive={isActive}
        collapsed={isDesktopCollapsed}
        onToggle={() => setIsDesktopCollapsed((collapsed) => !collapsed)}
        drawerOpen={sidebarOpen}
        onCloseDrawer={() => setSidebarOpen(false)}
        theme={navigationTheme}
        onToggleTheme={() => setNavigationTheme((theme) => theme === "dark" ? "light" : "dark")}
        studentName={studentName}
      />

      {/* Main content */}
      <div className={`student-layout__content flex flex-col flex-1 w-full max-w-full ${isPrimaryRoute ? 'overflow-x-clip' : 'overflow-x-hidden'}`}>
        {/* Top header */}
        <header className={`student-layout__header sticky top-0 z-40 flex xl:hidden items-center justify-between ${isSparkScienceActivity || isAvatarActivity ? 'h-12 shrink-0' : 'h-16'} px-4 bg-background xl:px-8`}>
          <div className="flex items-center">
            {(scienceBackTarget || isPrimaryRoute) && (
              <Button variant="ghost" size="icon" onClick={handleBack} aria-label="Back">
                <ChevronLeft className="h-5 w-5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="student-nav__control xl:hidden"
              aria-label="Open mobile menu"
              aria-expanded={sidebarOpen}
              aria-controls="student-mobile-drawer"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </Button>
          </div>
          <h1 className="text-md font-medium tracking-tight">
            {formattedTitle}
          </h1>

          <Button
            onClick={handleLogout}
            size="sm"
            variant="ghost"
            className="group h-10 w-10 p-0 flex items-center justify-center border-0 outline-none focus:outline-none focus:ring-0 hover:border-0 active:border-0 bg-transparent hover:bg-transparent overflow-hidden"
            style={{ border: "none", boxShadow: "none" }}
          >
            <svg
              width="38"
              height="38"
              viewBox="0 0 38 38"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                width="38"
                height="38"
                rx="10.2"
                fill="#FFE3E3"
                className="group-hover:fill-[#ffb3b3] transition-colors duration-200"
              />
              <path
                d="M20.3573 16.1959C20.1589 13.8912 18.9745 12.9501 16.3817 12.9501H16.2985C13.4368 12.9501 12.2908 14.096 12.2908 16.9577V21.1318C12.2908 23.9935 13.4368 25.1394 16.2985 25.1394H16.3817C18.9553 25.1394 20.1397 24.2112 20.3509 21.9449M16.4521 19.0384H23.7376M22.3099 16.8937L24.4546 19.0384L22.3099 21.183"
                stroke="#D70004"
                strokeWidth="0.960297"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="group-hover:stroke-[#a00003] transition-colors duration-200"
              />
            </svg>
          </Button>
        </header>
        <header className={`student-layout__header sticky top-0 z-40 hidden xl:flex items-center justify-between bg-background px-8 ${isSparkScienceActivity || isAvatarActivity ? 'h-12 shrink-0 py-2' : 'h-16 py-10'}`}>
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              aria-label="Back"
              className="mr-2"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-2xl font-bold">{formattedTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Logout */}
            <Button
              onClick={handleLogout}
              size="sm"
              variant="ghost"
              className="group h-10 w-10 p-0 flex items-center justify-center border-0 outline-none focus:outline-none focus:ring-0 hover:border-0 active:border-0 bg-transparent hover:bg-transparent overflow-hidden"
              style={{ border: "none", boxShadow: "none" }}
            >
              <svg
                width="38"
                height="38"
                viewBox="0 0 38 38"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect
                  width="37.4098"
                  height="37.4098"
                  rx="10.0205"
                  fill="#FFE3E3"
                  className="group-hover:fill-[#ffb3b3] transition-colors duration-200"
                />
                <path
                  d="M20.3573 16.1959C20.1589 13.8912 18.9745 12.9501 16.3817 12.9501H16.2985C13.4368 12.9501 12.2908 14.096 12.2908 16.9577V21.1318C12.2908 23.9935 13.4368 25.1394 16.2985 25.1394H16.3817C18.9553 25.1394 20.1397 24.2112 20.3509 21.9449M16.4521 19.0384H23.7376M22.3099 16.8937L24.4546 19.0384L22.3099 21.183"
                  stroke="#D70004"
                  strokeWidth="0.960297"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="group-hover:stroke-[#a00003] transition-colors duration-200"
                />
              </svg>
            </Button>
          </div>
        </header>

        {/* Main Content */}
        <main className={`flex-1 w-full max-w-full ${isPrimaryRoute ? 'overflow-x-clip' : 'overflow-x-hidden'}`}>
          <div className={`${isAvatarActivity ? 'px-2 py-2 sm:px-4' : isSparkScienceActivity ? 'px-4 py-2' : 'p-4'} w-full max-w-full ${isPrimaryRoute ? 'overflow-x-clip' : 'overflow-x-hidden'}`}>{children}</div>
        </main>
      </div>

      <StudentReportModal
        isOpen={isReportModalOpen}
        onClose={handleCloseReportModal}
        studentData={studentProfileData}
      />
    </div>
  );
}
