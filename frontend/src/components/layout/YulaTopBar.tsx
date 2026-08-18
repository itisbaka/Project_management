import { apiFetch } from "../../lib/api";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";

export type Theme = "dark" | "light";

type CurrentUser = { id: string; name: string; email: string; role: string };
export type TopbarProject = {
  id: string;
  name: string;
  schedules: { id: string; name: string; _count: { activities: number } }[];
};

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

interface Props {
  theme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  projectId?: string;
  currentProject?: TopbarProject | null;
}

export default function YulaTopBar({ theme: controlledTheme, onThemeChange, projectId = "895399", currentProject }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef<HTMLDivElement | null>(null);
  const [theme, setTheme] = useState<Theme>(() => {
    if (controlledTheme) return controlledTheme;
    const stored = window.localStorage.getItem("yula-theme");
    return stored === "light" || stored === "dark" ? stored : "dark";
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileHover, setProfileHover] = useState(false);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (controlledTheme) setTheme(controlledTheme);
  }, [controlledTheme]);

  useEffect(() => {
    apiFetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((result) => result?.ok && setUser(result.data))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setProfileOpen(false);
    setProfileHover(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (!profileRef.current?.contains(event.target as Node)) setProfileOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setProfileHover(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function applyTheme(next: Theme) {
    setTheme(next);
    onThemeChange?.(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("yula-theme", next);
  }

  function toggleTheme() {
    applyTheme(theme === "dark" ? "light" : "dark");
  }

  async function handleSignOut() {
    setSigningOut(true);
    try { await apiFetch("/api/auth/logout", { method: "POST" }); }
    finally { navigate("/login", { replace: true }); }
  }

  const inProject = location.pathname.startsWith("/projects/") && !location.pathname.includes("templates");
  const onScheduler = inProject && location.pathname.includes("/schedule");
  const displayName = user?.name ?? "Project user";
  const initials = initialsFor(displayName);

  return (
    <header className="yula-topbar modern-topbar">
      <div className="yula-topbar-left">
        <Link to="/home" className="yula-brand" aria-label="Yula home">
          <img src="/yula-logo.svg" alt="YULA" className="yula-logo-image" />
        </Link>
        <div className="topbar-divider" />
        <div className="workspace-title">
          <span>PROJECT PLATFORM</span>
          <strong>Workspace</strong>
        </div>
      </div>

      <nav className="yula-topbar-nav" aria-label="Primary">
        <NavLink end to="/home" className={({ isActive }) => `yula-topbar-nav-link ${isActive ? "yula-topbar-nav-link-active" : ""}`}>Overview</NavLink>
        <NavLink end to="/projects" className={({ isActive }) => `yula-topbar-nav-link ${isActive ? "yula-topbar-nav-link-active" : ""}`}>Projects</NavLink>
        <NavLink end to="/projects/templates" className={({ isActive }) => `yula-topbar-nav-link ${isActive ? "yula-topbar-nav-link-active" : ""}`}>Templates</NavLink>
      </nav>

      <div className="yula-topbar-right">
        {inProject && !onScheduler && (
          <Link to={`/projects/${currentProject?.id ?? projectId}/schedule`} className="topbar-quick-action">Open scheduler <span>→</span></Link>
        )}
        <button className="topbar-icon-button" title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={toggleTheme}>{theme === "dark" ? "☼" : "◐"}</button>
        <button className="topbar-icon-button" title="Help">?</button>
        <div
          className="profile-wrapper"
          ref={profileRef}
          onMouseEnter={() => setProfileHover(true)}
          onMouseLeave={() => setProfileHover(false)}
        >
          <button className={`topbar-profile modern-profile ${profileOpen || profileHover ? "is-open" : ""}`} onClick={() => setProfileOpen((v) => !v)} aria-label="Open profile menu" aria-expanded={profileOpen}>
            <span className="profile-avatar">{initials}</span>
            <span className="profile-name">{displayName}</span>
            <span className="profile-chevron">⌄</span>
          </button>
          {(profileOpen || profileHover) && (
            <div className="profile-menu modern-profile-menu" onMouseEnter={() => setProfileHover(true)}>
              <div className="profile-menu-user">
                <div className="profile-menu-avatar">{initials}</div>
                <div><strong>{displayName}</strong><span>{user?.role === "ADMIN" ? "Administrator" : user?.email ?? "Project user"}</span></div>
              </div>
              <div className="profile-menu-divider" />
              <button onClick={toggleTheme}>{theme === "dark" ? "☼  Light theme" : "◐  Dark theme"}</button>
              <button onClick={() => navigate("/projects")}>▣  Projects</button>
              <div className="profile-menu-divider" />
              <button onClick={handleSignOut} disabled={signingOut}>{signingOut ? "Signing out…" : "↪  Sign out"}</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
