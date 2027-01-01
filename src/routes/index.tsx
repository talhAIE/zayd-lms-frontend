import AdaptivePage from '@/pages/student/adaptive-learning/AdaptivePage';
import { lazy, Suspense } from "react";
import OnboardingPage from "@/pages/public/OnboardingPage";
import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "@/redux/hooks";

// Layouts
import { StudentLayout } from "@/components/layouts/student-layout";
import { TeacherLayout } from "@/components/layouts/teacher-layout";

// Public Pages
import Main from "@/pages/public/Main";
import MainChinese from "@/pages/public/chinese/Main";
import ContactUs from "@/pages/public/contact-us";
import ChineseContactUs from "@/pages/public/chinese/ChineseContactUs";

// Student Pages
import StudentCourses from "@/pages/student/courses";
import { PracticeGradebook } from "@/components/PracticeGradebook";
import { PrimaryPage } from '@/pages/student/primary';
import { NafsStudentSession } from "@/components/nafs/NafsSession";
import { NafsAttemptPage, NafsOverviewPage } from "@/pages/student/nafs/NafsStudent";
import { NafsCoursePage, NafsSimulatorTestsPage, NafsPracticeCollectionsPage, NafsPracticeOverviewPage } from '@/pages/student/nafs/NafsNavigation';
import { NafsPracticeSessionPage } from '@/pages/student/nafs/NafsPracticeSession';
import { StepSession } from '@/components/step/StepSession';
import { StepCoursePage, StepSectionPage } from '@/pages/student/step/StepStudent';
import { StepPracticeTopicPage as StepTopicPage, StepPracticeAttemptPage as StepAttemptPage } from '@/components/step/StepPractice';
import { ScienceSession } from "@/components/science/ScienceSession";
import { ScienceCoursePage, ScienceUnitPage, ScienceActivityPage } from "@/pages/student/science/ScienceJourney";
import { SparkScienceCoursePage, SparkScienceUnitPage, SparkScienceActivityPage } from "@/pages/student/science/SparkScienceJourney";
import CourseUnits from "@/pages/student/course-units";
import UnitLessons from "@/pages/student/unit-lessons";
import UnitOverview from "@/pages/student/unit-overview";
import Lesson from "@/pages/student/lesson";
import ComponentModePlay from "@/pages/student/ComponentModePlay";
import DirectActivityPlay from "@/pages/student/DirectActivityPlay";
import { AvatarModePage, AvatarTopicsPage, AvatarReadingPage, AvatarListeningPage, AvatarRoleplayPage } from '@/pages/student/avatar-reading/AvatarReadingJourney';
import StudentDashboard from "@/pages/student/dashboard";
import DebateModeTopics from "@/pages/student/topics/DebateModeTopics";
import ReadingModeTopics from "@/pages/student/topics/ReadingModeTopics";
import ArabicReadingPage from '@/pages/student/arabic-reading/ArabicReadingPage';
import PublicReadingPage from '@/pages/public-reading/PublicReadingPage';
import RolePlayModeTopics from "@/pages/student/topics/RolePlayModeTopics";
import ListeningModeTopics from "@/pages/student/topics/ListeningModeTopics";
import Chat from "@/pages/student/ChatPage";

// Teacher Pages
import TeacherDashboard from "@/pages/teacher/dashboard";
import AdminDashboard, { AdminStudentProfile } from "@/pages/admin/AdminDashboard";
import DiagnosticImpactReport from "@/pages/admin/DiagnosticImpactReport";
import { isDirectoryAdmin, isZaydSuperAdmin } from "@/utils/adminRoles";
import StudentProfile from "@/pages/teacher/student-profile";

// Auth Pages
// import { AuthLayout } from "@/components/layouts/auth-layout";
import LoginPage from "@/pages/auth/login";
import Leaderboard from "@/pages/student/Leaderboard";

import Rewards from "@/pages/student/Rewards";
import Support from "@/pages/student/support";

const StepLandingPage = lazy(() => import("@/pages/public/step/StepLandingPage"));

const AppRoutes = () => {
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);

  const HomeRedirect = () => {
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return (
      <Navigate
        to={
          isDirectoryAdmin(user?.role) ? "/admin/dashboard" : String(user?.role).toLowerCase() === "teacher"
            ? "/teacher/dashboard"
            : "/student/dashboard"
        }
        replace
      />
    );
  };

  const AdminRoute = ({ children, superAdminOnly = false }: { children: JSX.Element; superAdminOnly?: boolean }) => {
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    if (!isDirectoryAdmin(user?.role)) return <Navigate to="/home" replace />;
    if (superAdminOnly && !isZaydSuperAdmin(user?.role)) return <Navigate to="/admin/dashboard" replace />;
    return <TeacherLayout portal="admin">{children}</TeacherLayout>;
  };

  return (
    <Routes>
      <Route path="/reading-demo" element={<PublicReadingPage />} />
      {/* Public Routes */}
      <Route path="/step" element={<Suspense fallback={<div className="min-h-screen bg-[#f3f9f4]" aria-label="جاري تحميل واحة STEP" />}><StepLandingPage /></Suspense>} />
      <Route path="/" element={isAuthenticated && isDirectoryAdmin(user?.role) ? <Navigate to="/admin/dashboard" replace /> : <Main />} />
      <Route path="/home" element={<HomeRedirect />} />
      <Route path="/admin/login" element={<Navigate to="/login" replace />} />
      <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/reports" element={<AdminRoute superAdminOnly><DiagnosticImpactReport /></AdminRoute>} />
      <Route path="/admin/students/:studentId" element={<AdminRoute><AdminStudentProfile /></AdminRoute>} />
      <Route path="/chinese" element={<MainChinese />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/contact-us" element={<ContactUs />} />
      <Route path="/chinese/contact-us" element={<ChineseContactUs />} />
      <Route
        path="/teacher/dashboard"
        element={
          <TeacherLayout>
            <TeacherDashboard />
          </TeacherLayout>
        }
      />
      <Route
        path="/teacher/student-profile/:studentId"
        element={
          <TeacherLayout>
            <StudentProfile />
          </TeacherLayout>
        }
      />
      <Route
        path="/login"
        element={
          // <AuthLayout>
          <LoginPage />
          // </AuthLayout>
        }
      />
      {/* <Route
        path="/signup"
        element={
          <AuthLayout>
            <SignupPage />
          </AuthLayout>
        }
      /> */}

      {/* Student Routes */}
      {/* Adaptive shell deliberately omits StudentLayout engagement effects. */}
      <Route path="/student/adaptive-learning" element={<AdaptivePage />} />
      <Route path="/student/adaptive-learning/*" element={<AdaptivePage />} />
      {/* Isolated Arabic shell: never wrap in StudentLayout's engagement effects. */}
      <Route path="/student/arabic-reading" element={<ArabicReadingPage />} />
      <Route path="/student/arabic-reading/:activityId" element={<ArabicReadingPage />} />
      <Route path="/student/3d-avatar" element={<StudentLayout><AvatarModePage /></StudentLayout>} />
      <Route path="/student/3d-avatar/reading" element={<StudentLayout><AvatarTopicsPage /></StudentLayout>} />
      <Route path="/student/3d-avatar/reading/:topicId" element={<StudentLayout><AvatarReadingPage /></StudentLayout>} />
      <Route path="/student/3d-avatar/listening" element={<StudentLayout><AvatarTopicsPage mode="listening" /></StudentLayout>} />
      <Route path="/student/3d-avatar/listening/:topicId" element={<StudentLayout><AvatarListeningPage /></StudentLayout>} />
      <Route path="/student/3d-avatar/roleplay" element={<StudentLayout><AvatarTopicsPage mode="roleplay" /></StudentLayout>} />
      <Route path="/student/3d-avatar/roleplay/:topicId" element={<StudentLayout><AvatarRoleplayPage /></StudentLayout>} />
      <Route path="/student/primary/:lessonId?" element={<PrimaryPage />} />
      <Route path="/student/step" element={<StudentLayout><StepSession /></StudentLayout>}>
        <Route path="courses/:courseId" element={<StepCoursePage />} />
        <Route path="sections/:sectionId" element={<StepSectionPage />} />
        <Route path="topics/:topicId" element={<StepTopicPage />} />
        <Route path="attempts/:attemptId" element={<StepAttemptPage />} />
        <Route index element={<Navigate to="/student/courses" replace />} />
        <Route path="*" element={<Navigate to="/student/courses" replace />} />
      </Route>
      <Route path="/student/nafs" element={<StudentLayout><NafsStudentSession /></StudentLayout>}>
        <Route path="courses/:courseId" element={<NafsCoursePage />} />
        <Route path="courses/:courseId/simulator" element={<NafsSimulatorTestsPage />} />
        <Route path="courses/:courseId/practice" element={<NafsPracticeCollectionsPage />} />
        <Route path="practice/collections/:collectionId" element={<NafsPracticeOverviewPage />} />
        <Route path="practice/sessions/:sessionId" element={<NafsPracticeSessionPage />} />
        <Route path="assessments/:assessmentId" element={<NafsOverviewPage />} />
        <Route path="attempts/:attemptId" element={<NafsAttemptPage />} />
        <Route path="*" element={<Navigate to="/student/courses" replace />} />
        <Route index element={<Navigate to="/student/courses" replace />} />
      </Route>
      <Route path="/student/science" element={<ScienceSession />}>
        <Route path="spark-science" element={<SparkScienceCoursePage />} />
        <Route path="spark-science/:unitSlug" element={<SparkScienceUnitPage />} />
        <Route path="spark-science/:unitSlug/activities/:activityKey" element={<SparkScienceActivityPage />} />
        <Route path="spark-science/unit-1" element={<Navigate to="/student/science/spark-science/unit-2" replace />} />
        <Route path="spark-science/unit-1/activities/:activityKey" element={<SparkScienceActivityPage />} />
        <Route path="courses/:courseKey" element={<ScienceCoursePage />} />
        <Route path="units/:unitKey" element={<ScienceUnitPage />} />
        <Route path="units/:unitKey/activities/:activityKey" element={<ScienceActivityPage />} />
        <Route path="*" element={<Navigate to="/student/courses" replace />} />
      </Route>
      <Route element={<StudentLayout><Outlet /></StudentLayout>}>
        <Route path="/student/dashboard" element={<StudentDashboard />} />
        <Route path="/student/achievements" element={<Rewards />} />
        <Route path="/student/courses" element={<StudentCourses />} />
        <Route path="/student/practice-gradebook" element={<PracticeGradebook />} />
        <Route path="/student/courses/:courseId" element={<CourseUnits />} />
        <Route path="/student/courses/:courseId/units/:unitId" element={<UnitLessons />} />
        <Route path="/student/courses/:courseId/units/:unitId/overview" element={<UnitOverview />} />
        <Route path="/student/courses/:courseId/units/:unitId/lessons/:lessonId" element={<Lesson />} />
        <Route path="/student/courses/:courseId/units/:unitId/lessons/:lessonId/modes/:modeId/direct" element={<DirectActivityPlay />} />
        <Route path="/student/courses/:courseId/units/:unitId/lessons/:lessonId/modes/:modeId" element={<ComponentModePlay />} />
        <Route path="/student/courses/reading-mode" element={<ReadingModeTopics />} />
        <Route path="/student/courses/roleplay-mode" element={<RolePlayModeTopics />} />
        <Route path="/student/courses/listening-mode" element={<ListeningModeTopics />} />
        <Route path="/student/courses/debate-mode" element={<DebateModeTopics />} />
        <Route path="/student/courses/chat/:topicId/:topicName" element={<Chat />} />
        <Route path="/student/leaderboard" element={<Leaderboard />} />
        <Route path="/student/support" element={<Support />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRoutes;
