import { Link } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import { useEffect, useMemo, useState } from "react";

type Project = { id: string; name: string; schedules: { id: string; name: string; currentVersion: number; _count: { activities: number } }[] };

export default function HomePage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/projects").then(async (r) => {
      if (!r.ok) throw new Error("Unable to load projects");
      const json = await r.json();
      setProjects(json.data?.projects ?? []);
    }).catch(() => setProjects([])).finally(() => setLoading(false));
  }, []);

  const activeProject = projects[0];
  const activityCount = useMemo(() => activeProject?.schedules.reduce((n, s) => n + s._count.activities, 0) ?? 0, [activeProject]);

  return <div className="workspace-page">
    <main className="workspace-main">
      <section className="hero-panel">
        <div><span className="eyebrow">YULA WORKSPACE</span><h1>Build with clarity.</h1><p>Projects, schedules and field activity organized around the work that matters.</p></div>
        <div className="hero-actions"><Link to="/projects" className="btn btn-primary">View projects <span>→</span></Link><Link to="/projects/templates" className="btn btn-secondary">Browse templates</Link></div>
      </section>

      <section className="metric-grid">
        <div className="metric-card"><span>Projects</span><strong>{loading ? "—" : projects.length}</strong><small>In your workspace</small></div>
        <div className="metric-card"><span>Schedules</span><strong>{loading ? "—" : activeProject?.schedules.length ?? 0}</strong><small>Current planning sets</small></div>
        <div className="metric-card"><span>Activities</span><strong>{loading ? "—" : activityCount.toLocaleString()}</strong><small>Tracked work items</small></div>
        <div className="metric-card accent-metric"><span>Platform</span><strong>Live</strong><small>PostgreSQL · Node · React</small></div>
      </section>

      <section className="workspace-section">
        <div className="section-heading"><div><span className="section-kicker">CURRENT WORK</span><h2>Continue where you left off</h2><p>Jump directly into the active construction workspace.</p></div><Link to="/projects" className="section-link">All projects →</Link></div>
        {loading ? <div className="skeleton-card" /> : activeProject ? <Link to={`/projects/${activeProject.id}/home`} className="project-hero-card"><div className="project-art"><span>YN</span><div className="project-art-grid" /></div><div className="project-hero-content"><div className="status-pill active">ACTIVE</div><h3>{activeProject.name}</h3><p>Construction project · {activeProject.schedules.length} schedule{activeProject.schedules.length === 1 ? "" : "s"}</p><div className="project-card-footer"><span>895399</span><span>{activityCount.toLocaleString()} activities</span><b>Open workspace →</b></div></div></Link> : <div className="empty-state"><div className="empty-icon">＋</div><h3>No projects yet</h3><p>Create or import a project to start planning.</p></div>}
      </section>

      <section className="workspace-section quick-grid">
        <div className="section-heading compact"><div><span className="section-kicker">QUICK ACCESS</span><h2>Tools for the day</h2></div></div>
        <Link to={activeProject ? `/projects/${activeProject.id}/schedule` : "/projects"} className="quick-card"><span className="quick-icon">◫</span><div><strong>Scheduler</strong><p>Review dates, progress and dependencies.</p></div><span>→</span></Link>
        <Link to="/projects/templates" className="quick-card"><span className="quick-icon">▦</span><div><strong>Project templates</strong><p>Reuse proven WBS structures and planning patterns.</p></div><span>→</span></Link>
      </section>
    </main>
  </div>;
}
