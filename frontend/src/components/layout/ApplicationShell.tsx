import { useEffect, useState, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import YulaTopBar, { type Theme } from "./YulaTopBar";

interface ApplicationShellProps {
  children?: ReactNode;
}

export default function ApplicationShell({ children }: ApplicationShellProps) {
  const location = useLocation();
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = window.localStorage.getItem("yula-theme");
    return stored === "light" || stored === "dark" ? stored : "dark";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("yula-theme", theme);
  }, [theme]);

  // The project id is encoded in the route, so the global header can keep
  // contextual actions correct without maintaining a second navigation state.
  const projectMatch = location.pathname.match(/^\/projects\/([^/]+)/);
  const projectId = projectMatch?.[1];
  return (
    <div className="global-application-shell">
      <YulaTopBar
        theme={theme}
        onThemeChange={setTheme}
        projectId={projectId ?? "895399"}
      />
      <div className="global-application-content">
        {children ?? <Outlet />}
      </div>
    </div>
  );
}
