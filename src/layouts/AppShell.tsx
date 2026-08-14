import { useEffect, useState } from "react";
import { Outlet, useLocation, useParams } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopHeader } from "./TopHeader";
import { usePlatform } from "../app/PlatformProvider";
import { useTheme } from "../app/ThemeProvider";

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const { projectId } = useParams();
  const location = useLocation();
  const { markProjectOpened, canAccessProject } = usePlatform();
  const { theme } = useTheme();
  const isHome = location.pathname === "/";

  useEffect(() => {
    if (projectId && canAccessProject(projectId)) markProjectOpened(projectId);
  }, [projectId, markProjectOpened, canAccessProject]);

  return (
    <div data-theme-mode={theme} className={`flex h-screen w-full ${isHome ? "home-chrome" : "bg-app text-ink"}`}>
      {!isHome && <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader />
        <main className={`min-h-0 flex-1 overflow-auto ${isHome ? "home-main" : "bg-app"}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
