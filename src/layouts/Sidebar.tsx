import { NavLink, useLocation, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { GLOBAL_NAV, PROJECT_NAV, projectPath } from "../navigation/navConfig";
import { usePlatform } from "../app/PlatformProvider";
import { BrandLogo } from "./BrandLogo";

function SectionLabel({ collapsed, children }: { collapsed: boolean; children: string }) {
  if (collapsed) {
    return <div className="mx-2 my-2 border-t border-line-soft" />;
  }
  return (
    <p className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{children}</p>
  );
}

export function Sidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { projectId } = useParams();
  const location = useLocation();
  const { state, projectById } = usePlatform();
  const contextProjectId = projectId ?? state.recentlyOpenedProjectIds[0];
  const project = contextProjectId ? projectById(contextProjectId) : undefined;
  const implementedProject = PROJECT_NAV.filter((item) => item.implemented);
  const upcomingProject = PROJECT_NAV.filter((item) => !item.implemented);

  const linkClass = (active: boolean, implemented: boolean) =>
    [
      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
      collapsed ? "justify-center" : "",
      !implemented
        ? "cursor-not-allowed text-ink-muted"
        : active
          ? "bg-ink text-white"
          : "text-ink-secondary hover:bg-elevated hover:text-ink",
    ].join(" ");

  return (
    <aside
      className={
        "flex h-full shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-150 " +
        (collapsed ? "w-[64px]" : "w-[232px]")
      }
    >
      <div className={"flex items-center border-b border-line-soft px-3 py-3 " + (collapsed ? "justify-center" : "justify-between")}>
        {!collapsed && <BrandLogo />}
        <button
          type="button"
          onClick={onToggle}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="rounded p-1 text-ink-muted hover:bg-elevated hover:text-ink-secondary"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        <SectionLabel collapsed={collapsed}>Workspace</SectionLabel>
        {GLOBAL_NAV.map((item) => (
          <NavLink
            key={item.id}
            to={item.path!}
            end={item.path === "/"}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) => "mx-2 mb-0.5 " + linkClass(isActive, true)}
          >
            <item.icon size={16} className="shrink-0" />
            {!collapsed && <span>{item.label}</span>}
          </NavLink>
        ))}

        <SectionLabel collapsed={collapsed}>Project</SectionLabel>
        {!collapsed && project && (
          <p className="mx-3 mb-1 truncate text-[11px] text-ink-muted" title={project.name}>
            {project.name}
          </p>
        )}
        {implementedProject.map((item) => {
          const to =
            project && (item.id === "overview" || item.id === "schedule" || item.id === "members")
              ? projectPath(project.id, item.id as "overview" | "schedule" | "members")
              : "#";
          const active =
            Boolean(project) &&
            (item.id === "overview"
              ? location.pathname.endsWith("/overview")
              : item.id === "members"
                ? location.pathname.includes("/members")
                : item.id === "schedule"
                  ? location.pathname.includes("/schedule")
                  : false);
          const available = Boolean(project);
          const title = !project ? `${item.label} — Open a project first` : item.label;

          if (!available) {
            return (
              <div key={item.id} title={title} className={"mx-2 mb-0.5 " + linkClass(false, false)}>
                <item.icon size={16} className="shrink-0" />
                {!collapsed && (
                  <span className="flex min-w-0 flex-1 items-center justify-between gap-1">
                    <span className="truncate">{item.label}</span>
                    <span className="text-[10px] text-ink-muted">Select</span>
                  </span>
                )}
              </div>
            );
          }

          return (
            <NavLink key={item.id} to={to} title={collapsed ? title : undefined} className={"mx-2 mb-0.5 " + linkClass(active, true)}>
              <item.icon size={16} className="shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          );
        })}

        {upcomingProject.length > 0 && (
          <>
            <SectionLabel collapsed={collapsed}>Coming soon</SectionLabel>
            {upcomingProject.map((item) => (
              <div
                key={item.id}
                title={`${item.label} — Coming soon`}
                className={"mx-2 mb-0.5 " + linkClass(false, false)}
              >
                <item.icon size={16} className="shrink-0" />
                {!collapsed && (
                  <span className="flex min-w-0 flex-1 items-center justify-between gap-1">
                    <span className="truncate">{item.label}</span>
                    <span className="rounded bg-elevated px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ink-muted">
                      Soon
                    </span>
                  </span>
                )}
              </div>
            ))}
          </>
        )}
      </nav>

      {!collapsed && (
        <div className="border-t border-line-soft px-3 py-2.5">
          <p className="text-[10px] text-ink-muted">Database-backed auth · development mode</p>
        </div>
      )}
    </aside>
  );
}
