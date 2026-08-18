import {
  useEffect,
  useState,
} from "react";

import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";

import { apiFetch } from "./src/lib/api";

import LoginPage from "./src/pages/LoginPage";
import SignupPage from "./src/pages/SignupPage";
import HomePage from "./src/pages/HomePage";
import MyHomePage from "./src/pages/MyHomePage";
import ProjectsPage from "./src/pages/ProjectsPage";
import ProjectTemplatesPage from "./src/pages/ProjectTemplatesPage";
import ProjectHomePage from "./src/pages/ProjectHomePage";
import SchedulePage from "./src/pages/SchedulePage";
import ScheduleDetailPage from "./src/pages/ScheduleDetailPage";

import ProjectShell from "./src/components/layout/ProjectShell";
import ApplicationShell from "./src/components/layout/ApplicationShell";

type AuthState =
  | "checking"
  | "authenticated"
  | "anonymous";

function ProtectedRoute() {
  const [state, setState] =
    useState<AuthState>("checking");

  const location = useLocation();

  useEffect(() => {
    let cancelled = false;

    apiFetch("/api/auth/me")
      .then((response) => {
        if (cancelled) {
          return;
        }

        setState(
          response.ok
            ? "authenticated"
            : "anonymous"
        );
      })
      .catch(() => {
        if (!cancelled) {
          setState("anonymous");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  if (state === "checking") {
    return (
      <main className="scheduler-loading">
        Loading...
      </main>
    );
  }

  if (state === "anonymous") {
    return (
      <Navigate
        to={`/login?from=${encodeURIComponent(
          location.pathname +
            location.search
        )}`}
        replace
      />
    );
  }

  return <Outlet />;
}

function PublicRoute() {
  const [state, setState] =
    useState<AuthState>("checking");

  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    apiFetch("/api/auth/me")
      .then((response) => {
        if (cancelled) {
          return;
        }

        if (response.ok) {
          navigate("/home", {
            replace: true,
          });
        } else {
          setState("anonymous");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState("anonymous");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (state === "checking") {
    return (
      <main className="scheduler-loading">
        Loading...
      </main>
    );
  }

  return <Outlet />;
}

function ProjectLayout() {
  const { projectId } =
    useParams<{
      projectId: string;
    }>();

  return (
    <ProjectShell
      projectId={projectId ?? "895399"}
    >
      <Outlet />
    </ProjectShell>
  );
}

export default function App() {
  return (
    <Routes>
      {/* PUBLIC ROUTES */}

      <Route element={<PublicRoute />}>
        <Route
          path="/login"
          element={<LoginPage />}
        />

        <Route
          path="/signup"
          element={<SignupPage />}
        />
      </Route>

      {/* PROTECTED ROUTES */}

      <Route element={<ProtectedRoute />}>
        <Route element={<ApplicationShell />}>
          <Route
            path="/"
            element={
              <Navigate
                to="/home"
                replace
              />
            }
          />

          <Route
            path="/home"
            element={<HomePage />}
          />

          <Route
            path="/projects"
            element={<ProjectsPage />}
          />

          <Route
            path="/projects/home"
            element={<MyHomePage />}
          />

          <Route
            path="/projects/templates"
            element={<ProjectTemplatesPage />}
          />

          {/* PROJECT ROUTES inherit the same global top bar and add only their
              project-specific sidebar/content shell. */}
          <Route
            path="/projects/:projectId"
            element={<ProjectLayout />}
          >
            <Route
              index
              element={
                <Navigate
                  to="home"
                  replace
                />
              }
            />

            <Route
              path="home"
              element={<ProjectHomePage />}
            />

            <Route
              path="schedule"
              element={<SchedulePage />}
            />

            <Route
              path="schedule/:scheduleId"
              element={<ScheduleDetailPage />}
            />
          </Route>

          <Route
            path="*"
            element={
              <Navigate
                to="/home"
                replace
              />
            }
          />
        </Route>
      </Route>
    </Routes>
  );
}