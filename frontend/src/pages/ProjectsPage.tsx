import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import { useEffect, useMemo, useState } from "react";

type Project = {
  id: string;
  name: string;
  updatedAt: string;
  schedules: { id: string; name: string; currentVersion: number; _count: { activities: number } }[];
};

function projectCode(project: Project) {
  const match = project.name.match(/^(\d+)\s*[-–]/);
  return match?.[1] ?? project.id.slice(0, 8);
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeOnly, setActiveOnly] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/projects")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load projects");
        const result = await response.json();
        if (!cancelled) setProjects(result.data?.projects ?? []);
      })
      .catch(() => { if (!cancelled) setProjects([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesSearch = !term || `${project.name} ${project.id} ${project.schedules.map((schedule) => schedule.name).join(" ")}`.toLowerCase().includes(term);
      const matchesStatus = !activeOnly || project.schedules.length > 0;
      return matchesSearch && matchesStatus;
    });
  }, [projects, query, activeOnly]);

  const totalActivities = projects.reduce((total, project) => total + project.schedules.reduce((sum, schedule) => sum + schedule._count.activities, 0), 0);
  const activeSchedules = projects.reduce((total, project) => total + project.schedules.length, 0);
  const latestUpdate = projects.reduce<string | null>((latest, project) => !latest || project.updatedAt > latest ? project.updatedAt : latest, null);

  return (
    <main className="projects-list-page">
      <section className="projects-page-hero">
        <div>
          <div className="breadcrumb">Workspace <span>/</span> Projects</div>
          <span className="section-kicker">PROJECT PORTFOLIO</span>
          <h1>Projects</h1>
          <p>Manage construction workspaces, schedules and the work connected to them.</p>
        </div>
        <div className="projects-hero-action"><span>WORKSPACES</span><strong>{loading ? "—" : projects.length}</strong><small>Connected to your organization</small></div>
      </section>

      <section className="project-metric-strip">
        <div className="project-summary-metric"><span>Total projects</span><strong>{loading ? "—" : projects.length}</strong><small>Across your workspace</small></div>
        <div className="project-summary-metric"><span>Active schedules</span><strong>{loading ? "—" : activeSchedules}</strong><small>Current planning sets</small></div>
        <div className="project-summary-metric"><span>Tracked activities</span><strong>{loading ? "—" : totalActivities.toLocaleString()}</strong><small>From PostgreSQL</small></div>
        <div className="project-summary-metric"><span>Latest update</span><strong>{loading ? "—" : latestUpdate ? new Date(latestUpdate).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—"}</strong><small>{latestUpdate ? new Date(latestUpdate).getFullYear() : "No updates"}</small></div>
      </section>

      <section className="projects-control-bar">
        <label className="projects-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects, schedules or IDs…" /></label>
        <div className="project-filter-group" role="group" aria-label="Project filters">
          <button type="button" className={!activeOnly ? "is-active" : ""} onClick={() => setActiveOnly(false)}>All projects</button>
          <button type="button" className={activeOnly ? "is-active" : ""} onClick={() => setActiveOnly(true)}>Active</button>
        </div>
        <span className="projects-result-count">{filtered.length} result{filtered.length === 1 ? "" : "s"}</span>
      </section>

      <section className="projects-section-heading">
        <div><span className="section-kicker">WORKSPACE DIRECTORY</span><h2>Your projects</h2><p>Open a workspace to review its overview or continue planning in the scheduler.</p></div>
      </section>

      {loading ? (
        <div className="projects-card-grid">{[1, 2].map((item) => <div className="skeleton-card projects-skeleton" key={item} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state projects-empty"><div className="empty-icon">▣</div><h3>No projects found</h3><p>Try another search term or switch back to all projects.</p></div>
      ) : (
        <div className="projects-card-grid">
          {filtered.map((project) => {
            const activityCount = project.schedules.reduce((total, schedule) => total + schedule._count.activities, 0);
            const schedule = project.schedules[0];
            return (
              <article
                className="project-directory-card"
                key={project.id}
                role="link"
                tabIndex={0}
                onClick={() => navigate(`/projects/${project.id}/home`)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    navigate(`/projects/${project.id}/home`);
                  }
                }}
              >
                <div className="project-directory-top">
                  <div className="project-directory-mark">YN</div>
                  <span className="status-pill active"><span className="status-pill-dot" />ACTIVE</span>
                  <span className="project-directory-code">{projectCode(project)}</span>
                </div>
                <div className="project-directory-body">
                  <h3>{project.name.replace(/^(\d+)\s*[-–]\s*/, "")}</h3>
                  <p>Construction workspace · {project.schedules.length} schedule{project.schedules.length === 1 ? "" : "s"}</p>
                  <div className="project-directory-meta">
                    <span><b>{activityCount.toLocaleString()}</b> activities</span>
                    <span><b>{project.schedules.length}</b> schedule{project.schedules.length === 1 ? "" : "s"}</span>
                    <span>Updated {new Date(project.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="project-directory-footer">
                  <div><span>Current schedule</span><strong>{schedule?.name ?? "No schedule"}</strong></div>
                  <div className="project-directory-actions"><Link to={`/projects/${project.id}/home`} className="btn btn-secondary" onClick={(event) => event.stopPropagation()}>Overview</Link>{schedule && <Link to={`/projects/${project.id}/schedule/${schedule.id}`} className="btn btn-primary" onClick={(event) => event.stopPropagation()}>Open scheduler <span>→</span></Link>}</div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
