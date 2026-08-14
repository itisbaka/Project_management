import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Bell, ChevronDown, CircleHelp, Moon, Sun, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { usePlatform } from "../app/PlatformProvider";
import { projectPath } from "../navigation/navConfig";
import { fmtDateTime, fmtShort } from "../features/schedule/utils/dates";
import { useTheme } from "../app/ThemeProvider";
import { BrandLogo } from "./BrandLogo";
import { apiLogOut } from "../app/apiClient";


function initialsFromName(name: string): string {
  const parts = name.replace(/\./g, " ").split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

export function TopHeader({ pageActions }: { pageActions?: ReactNode }) {
  const { projectId, scheduleId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const { state, currentUser, projectById, accessibleProjects, scheduleForProject } = usePlatform();
  const { theme, toggleTheme } = useTheme();
  const isHome = location.pathname === "/";

  const allowed = accessibleProjects();
  const project = projectId ? projectById(projectId) : undefined;
  const schedule = project ? scheduleForProject(project.id) : undefined;

  const homeProject =
    allowed.find((p) => p.id === state.recentlyOpenedProjectIds[0]) ?? allowed[0];
  const homeSchedule = homeProject ? scheduleForProject(homeProject.id) : undefined;

  let crumb = "Dashboard";
  if (location.pathname === "/projects") crumb = "Projects";
  else if (location.pathname.endsWith("/overview")) crumb = "Overview";
  else if (location.pathname.endsWith("/members")) crumb = "Members";
  else if (scheduleId) crumb = "Schedule workspace";
  else if (location.pathname.includes("/schedule")) crumb = "Schedule";

  const initials = project
    ? initialsFromName(project.name)
    : "PM";

  const userInitials = initialsFromName(currentUser.name);

  const onSelectProject = (next: string) => {
    if (!next) {
      navigate("/projects");
      return;
    }
    const rest = location.pathname.includes("/members")
      ? "members"
      : location.pathname.includes("/schedule")
        ? "schedule"
        : "overview";
    navigate(projectPath(next, rest));
  };

  const handleLogout = async () => {
    await apiLogOut();
    navigate("/login");
  };

  const themeButton = (
    <button
      type="button"
      onClick={toggleTheme}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      className="theme-toggle"
    >
      {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );

  if (isHome) {
    return (
      <header className="home-topbar flex h-[58px] shrink-0 items-center gap-3 border-b px-5 sm:px-6">
        <BrandLogo />
        <div className="hidden h-8 w-px bg-line sm:block" />

        {allowed.length > 0 && homeProject ? (
          <label className="relative min-w-0 max-w-[min(100%,420px)] flex-1 cursor-pointer sm:flex-none">
            <span className="flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-elevated">
              <span className="project-logo-mini">
                {initialsFromName(homeProject.name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">{homeProject.name}</span>
                {homeSchedule && (
                  <span className="block truncate text-[11px] text-ink-muted">{homeSchedule.name}</span>
                )}
              </span>
              <ChevronDown size={14} className="shrink-0 text-ink-muted" />
            </span>
            <select
              value={homeProject.id}
              onChange={(e) => onSelectProject(e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label="Open project"
            >
              {allowed.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span className="text-sm text-ink-muted">No accessible projects</span>
        )}

        <div className="min-w-0 flex-1" />

        {themeButton}
        <button
          type="button"
          title="Help — Coming soon"
          className="icon-button"
        >
          <CircleHelp size={17} />
        </button>

        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-elevated"
            title={`${currentUser.name} (${currentUser.email})`}
          >
            <span className="user-avatar">{userInitials}</span>
            <div className="hidden text-left sm:block">
              <div className="text-sm font-medium text-ink-secondary">{currentUser.name}</div>
              <div className="text-xs text-ink-muted">{currentUser.email}</div>
            </div>
            <ChevronDown size={14} className="text-ink-muted" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-1 w-48 bg-elevated border border-line rounded-lg shadow-lg z-50">
              <div className="p-3 border-b border-line">
                <div className="text-sm font-medium text-ink">{currentUser.name}</div>
                <div className="text-xs text-ink-muted">{currentUser.email}</div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-surface rounded"
              >
                <LogOut size={16} />
                Log Out
              </button>
            </div>
          )}
        </div>
      </header>
    );
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-line bg-surface px-5">
      {project ? (
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-ink text-[10px] font-semibold text-white">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
              <span>Construction PM</span>
              <span>/</span>
              <span className="text-ink-secondary">{crumb}</span>
            </div>
            <Link
              to={projectPath(project.id, "overview")}
              className="block truncate text-sm font-semibold text-ink hover:underline"
            >
              {project.name}
            </Link>
          </div>
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="font-medium text-ink-secondary">Construction PM</span>
            <span>/</span>
            <span className="text-ink">{crumb}</span>
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1" />

      {allowed.length > 0 && (
        <label className="hidden items-center gap-2 text-sm text-ink-secondary md:flex">
          <span className="text-xs text-ink-muted">Project</span>
          <span className="relative">
            <select
              value={project?.id ?? ""}
              onChange={(e) => onSelectProject(e.target.value)}
              className="appearance-none rounded-md border border-line bg-surface py-1.5 pl-2.5 pr-8 text-sm text-ink"
            >
              {!project && <option value="">Select project</option>}
              {allowed.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted" />
          </span>
        </label>
      )}

      {pageActions}

      {themeButton}

      <button type="button" title="Notifications — Coming soon" className="rounded p-2 text-ink-muted hover:bg-elevated">
        <Bell size={16} />
      </button>

      {schedule && (
        <span className="hidden text-[10px] text-ink-muted lg:inline">
          {fmtShort(project?.start_date ?? "")} – {fmtShort(project?.finish_date ?? "")} · Updated {fmtDateTime(schedule.updated_at)}
        </span>
      )}
    </header>
  );
}
