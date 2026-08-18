import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PlatformProvider } from "./app/PlatformProvider";
import { ThemeProvider } from "./app/ThemeProvider";
import { AppShell } from "./layouts/AppShell";
import { ProjectAccessGate } from "./layouts/ProjectAccessGate";
import { GlobalDashboardPage } from "./pages/GlobalDashboardPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { ProjectTemplatesPage } from "./pages/ProjectTemplatesPage";
import { ProjectTemplateDetailPage } from "./pages/ProjectTemplateDetailPage";
import { ProjectOverviewPage } from "./pages/ProjectOverviewPage";
import { ScheduleHubPage } from "./pages/ScheduleHubPage";
import { ScheduleWorkspacePage } from "./pages/SchedulePage";
import { MembersPage } from "./pages/MembersPage";
import { LoginPage } from "./pages/LoginPage";
import { SignUpPage } from "./pages/SignUpPage";
import { AuthGuard } from "./layouts/AuthGuard";
import { useEffect, useState } from "react";
import { apiGetCurrentUser } from "./app/apiClient";

function ProtectedLayout() {
  return (
    <PlatformProvider>
      <AppShell />
    </PlatformProvider>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    // Check if user is authenticated on app load
    const checkAuth = async () => {
      const result = await apiGetCurrentUser();
      setIsAuthenticated(result.ok);
    };
    checkAuth();
  }, []);

  if (isAuthenticated === null) {
    // Loading state
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="text-ink-muted">Loading...</div>
      </div>
    );
  }

  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />} />
          <Route path="/signup" element={isAuthenticated ? <Navigate to="/" replace /> : <SignUpPage />} />

          {/* Protected routes */}
          <Route element={<AuthGuard />}>
            <Route path="/" element={<ProtectedLayout />}>
              <Route index element={<GlobalDashboardPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/project-templates" element={<ProjectTemplatesPage />} />
              <Route path="/templates/:templateId" element={<ProjectTemplateDetailPage />} />
              <Route path="/projects/:projectId" element={<ProjectAccessGate />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<ProjectOverviewPage />} />
                <Route path="schedule" element={<ScheduleHubPage />} />
                <Route path="schedule/:scheduleId" element={<ScheduleWorkspacePage />} />
                <Route path="members" element={<MembersPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
