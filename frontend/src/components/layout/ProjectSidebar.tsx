import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

export type SidebarProject = {
  id: string;
  name: string;
  updatedAt?: string;
  schedules: { id: string; name: string; currentVersion?: number; _count: { activities: number } }[];
};

type Item = { label: string; icon: string; to?: string; soon?: boolean };

interface Props {
  projectId: string;
  projects: SidebarProject[];
  currentProject?: SidebarProject | null;
}

function projectShortId(project: SidebarProject) {
  const match = project.name.match(/^(\d+)\s*[-–]/);
  return match?.[1] ?? project.id.slice(0, 8);
}

export default function ProjectSidebar({ projectId, projects, currentProject }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const selectorRef = useRef<HTMLDivElement | null>(null);
  const [projectOpen, setProjectOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!projectOpen) return;
    function handleOutside(event: MouseEvent) {
      if (!selectorRef.current?.contains(event.target as Node)) setProjectOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [projectOpen]);

  useEffect(() => {
    setProjectOpen(false);
    setQuery("");
  }, [location.pathname]);

  const filteredProjects = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return projects;
    return projects.filter((project) => `${project.name} ${project.id}`.toLowerCase().includes(term));
  }, [projects, query]);

  const base = `/projects/${projectId}`;
  const primary: Item[] = [
    { label: "Overview", icon: "⌂", to: `${base}/home` },
    { label: "Schedule", icon: "◫", to: `${base}/schedule` },
    { label: "Activity", icon: "✓", soon: true },
    { label: "Files", icon: "▱", soon: true },
    { label: "Issues", icon: "!", soon: true },
    { label: "Forms", icon: "□", soon: true },
    { label: "Photos", icon: "▧", soon: true },
  ];
  const management: Item[] = [
    { label: "Reports", icon: "◒", soon: true },
    { label: "Team", icon: "◎", soon: true },
    { label: "Messages", icon: "◇", soon: true },
  ];

  const render = (item: Item) => {
    const active = item.to ? location.pathname === item.to || (item.label === "Schedule" && location.pathname.startsWith(`${base}/schedule`)) : false;
    if (item.soon) {
      return <div key={item.label} className="sidebar-item sidebar-item-disabled"><span className="sidebar-icon">{item.icon}</span><span className="sidebar-label">{item.label}</span><span className="coming-soon-badge">Soon</span></div>;
    }
    return <Link key={item.label} to={item.to!} className={`sidebar-item ${active ? "sidebar-item-active" : ""}`}><span className="sidebar-icon">{item.icon}</span><span className="sidebar-label">{item.label}</span></Link>;
  };

  const selected = currentProject ?? projects.find((project) => project.id === projectId) ?? null;
  const activityCount = selected?.schedules.reduce((total, schedule) => total + schedule._count.activities, 0) ?? 0;

  return (
    <aside className="project-sidebar modern-sidebar">
      <div className="sidebar-project-selector" ref={selectorRef}>
        <button type="button" className={`sidebar-project-card ${projectOpen ? "is-open" : ""}`} onClick={() => setProjectOpen((open) => !open)} aria-expanded={projectOpen}>
          <span className="sidebar-project-mark">YN</span>
          <span className="sidebar-project-copy">
            <strong>{selected?.name ?? "Select project"}</strong>
            <span>{selected ? `${projectShortId(selected)} · Active` : "Choose a workspace"}</span>
          </span>
          <span className="sidebar-project-chevron">⌄</span>
        </button>

        {projectOpen && (
          <div className="project-selector-popover">
            <div className="project-selector-heading"><div><span>PROJECTS</span><strong>Switch workspace</strong></div><button type="button" onClick={() => setProjectOpen(false)} aria-label="Close project selector">×</button></div>
            {projects.length > 5 && <label className="project-selector-search"><span>⌕</span><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects…" /></label>}
            <div className="project-selector-list">
              {filteredProjects.map((project) => {
                const active = selected?.id === project.id;
                const count = project.schedules.reduce((total, schedule) => total + schedule._count.activities, 0);
                return <button type="button" key={project.id} className={`project-selector-option ${active ? "is-selected" : ""}`} onClick={() => { navigate(`/projects/${project.id}/home`); setProjectOpen(false); }}>
                  <span className="project-option-mark">YN</span>
                  <span className="project-option-copy"><strong>{project.name}</strong><span>{projectShortId(project)} · {project.schedules.length} schedule{project.schedules.length === 1 ? "" : "s"} · {count.toLocaleString()} activities</span></span>
                  {active && <span className="project-option-check">✓</span>}
                </button>;
              })}
              {filteredProjects.length === 0 && <div className="project-selector-empty">No matching projects.</div>}
            </div>
            <Link to="/projects" className="project-selector-all" onClick={() => setProjectOpen(false)}>View all projects <span>→</span></Link>
          </div>
        )}
      </div>

      <div className="sidebar-scroll">
        <div className="sidebar-section"><div className="sidebar-section-title">WORKSPACE</div>{primary.map(render)}</div>
        <div className="sidebar-divider" />
        <div className="sidebar-section"><div className="sidebar-section-title">MANAGEMENT</div>{management.map(render)}</div>
      </div>
      <div className="sidebar-footer"><div className="sidebar-status"><span className="status-dot" /> All systems operational</div><div className="sidebar-version">{activityCount ? `${activityCount.toLocaleString()} activities · ` : ""}Yula Project Platform · 2026</div></div>
    </aside>
  );
}
