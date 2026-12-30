import { useEffect, useLayoutEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { SoundProvider, useSoundEnabled as useLibrarySoundEnabled } from "react-sounds";
import { AuthProvider } from "./auth/AuthContext";
import {
  AdminPage,
  ActivatePage,
  CoachAthleteInvitePage,
  CoachLandingPage,
  CoachPage,
  DownloadPage,
  HomePage,
  LoginPage,
  PrivacyPageRoute,
  DeleteAccountPageRoute,
  RefundPolicyPageRoute,
  SharedPostRoute,
  StudentPage,
  TermsPageRoute
} from "./auth/pages";
import { AuthenticatedRoute, GuestRoute, ProtectedRoute, RoleHomeRedirect, SessionGate } from "./auth/RouteGuards";
import { paths } from "./auth/paths";
import { applyDocumentTheme, useUiPrefsStore } from "./stores/uiPrefsStore";
import { ALL_UI_SOUND_PRELOAD } from "./lib/ui-sounds";
import { installShellStateFlush } from "./lib/shell-persist";
import { MarketingTracker } from "./components/marketing/MarketingTracker";
import { ConsentBanner } from "./components/marketing/ConsentBanner";
import { BlogArticlePage, BlogListPage } from "./components/blog/BlogPages";

const AppRoutes = () => (
  <SessionGate>
    <MarketingTracker />
    <ConsentBanner />
    <div className="app-view-stage is-visible">
      <Routes>
        <Route path={paths.home} element={<HomePage />} />
        <Route path={paths.coachLanding} element={<CoachLandingPage />} />
        <Route path={paths.activate} element={<ActivatePage />} />
        <Route path={paths.download} element={<DownloadPage />} />
        <Route path={paths.terms} element={<TermsPageRoute />} />
        <Route path={paths.privacy} element={<PrivacyPageRoute />} />
        <Route path={paths.refundPolicy} element={<RefundPolicyPageRoute />} />
        <Route path={paths.deleteAccount} element={<DeleteAccountPageRoute />} />
        <Route path={paths.sharedPost} element={<SharedPostRoute />} />
        <Route path={paths.blog} element={<BlogListPage />} />
        <Route path={paths.blogPost} element={<BlogArticlePage />} />

        <Route element={<GuestRoute />}>
          <Route path={paths.login} element={<LoginPage />} />
          <Route path={paths.conviteCoach} element={<CoachAthleteInvitePage />} />
        </Route>

        <Route path={paths.app} element={<RoleHomeRedirect />} />

        <Route element={<ProtectedRoute role="ADMIN" />}>
          <Route path={paths.admin} element={<AdminPage />} />
        </Route>

        <Route element={<ProtectedRoute role="USER" />}>
          <Route path={paths.student} element={<StudentPage />} />
        </Route>

        <Route element={<AuthenticatedRoute />}>
          <Route path={paths.coach} element={<CoachPage />} />
        </Route>

        <Route path="*" element={<Navigate to={paths.home} replace />} />
      </Routes>
    </div>
  </SessionGate>
);

export const App = () => {
  const theme = useUiPrefsStore((state) => state.theme);
  const soundEnabled = useUiPrefsStore((state) => state.soundEnabled);

  useLayoutEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  useEffect(() => {
    useUiPrefsStore.getState().hydrate();
  }, []);

  useEffect(() => {
    return installShellStateFlush();
  }, []);

  return (
    <SoundProvider initialEnabled={soundEnabled} preload={ALL_UI_SOUND_PRELOAD}>
      <SoundLibrarySync enabled={soundEnabled} />
      <AuthProvider>
        <div className={`ui-shell h-dvh min-h-dvh ${theme === "dark" ? "theme-dark" : "theme-light"}`}>
          <AppRoutes />
        </div>
      </AuthProvider>
    </SoundProvider>
  );
};

function SoundLibrarySync({ enabled }: { enabled: boolean }) {
  const [, setLibraryEnabled] = useLibrarySoundEnabled();
  useEffect(() => {
    setLibraryEnabled(enabled);
  }, [enabled, setLibraryEnabled]);
  return null;
}
