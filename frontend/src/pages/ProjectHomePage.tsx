import { Link, useParams } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import { useEffect, useMemo, useState } from "react";

type Schedule = { id: string; name: string; currentVersion: number; _count: { activities: number } };
type Project = { id: string; name: string; schedules: Schedule[] };
type Activity = { id: string; name: string; activityType: string; startDate: string | null; finishDate: string | null; percentComplete: number; isCritical: boolean };

const dateFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

export default function ProjectHomePage() {
  const { projectId = "895399" } = useParams();
  const [project, setProject] = useState<Project | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const p = await apiFetch(`/api/projects/${projectId}`);
        if (!p.ok) throw new Error("Project not found");
        const pj = await p.json();
        if (cancelled) return;
        setProject(pj.data.project);
        const schedule = pj.data.project.schedules[0];
        if (schedule) {
          const a = await apiFetch(`/api/schedules/${schedule.id}/activities`);
          if (a.ok && !cancelled) setActivities(await a.json());
        }
      } finally { if (!cancelled) setLoading(false); }
    }
    load(); return () => { cancelled = true; };
  }, [projectId]);

  const stats = useMemo(() => {
    const dated = activities.filter(a => a.startDate || a.finishDate);
    const progress = activities.length ? activities.reduce((sum, a) => sum + Number(a.percentComplete || 0), 0) / activities.length : 0;
    const overdue = activities.filter(a => a.finishDate && new Date(a.finishDate) < new Date() && Number(a.percentComplete) < 100).length;
    const critical = activities.filter(a => a.isCritical).length;
    return { progress, overdue, critical, dated };
  }, [activities]);

  if (loading) return <main className="page-loading"><div className="loading-orb"/><span>Loading project workspace…</span></main>;
  if (!project) return <main className="scheduler-error"><h1>Project unavailable</h1><p>We could not load this project.</p><Link to="/projects" className="btn btn-primary">Back to projects</Link></main>;
  const schedule = project.schedules[0];

  return <main className="project-overview-page">
    <section className="project-overview-hero">
      <div><div className="breadcrumb">Projects <span>/</span> {project.name}</div><div className="title-with-status"><div className="project-mark-large">YN</div><div><span className="status-pill active">ACTIVE PROJECT</span><h1>{project.name}</h1><p>Construction planning workspace · Project {project.id}</p></div></div></div>
      {schedule && <Link to={`/projects/${project.id}/schedule/${schedule.id}`} className="btn btn-primary">Open scheduler <span>→</span></Link>}
    </section>

    <section className="metric-grid project-metrics"><div className="metric-card"><span>Schedule progress</span><strong>{Math.round(stats.progress)}%</strong><div className="mini-progress"><i style={{ width: `${stats.progress}%` }}/></div></div><div className="metric-card"><span>Activities</span><strong>{activities.length.toLocaleString()}</strong><small>Loaded from PostgreSQL</small></div><div className="metric-card"><span>Critical work</span><strong>{stats.critical}</strong><small>Activities marked critical</small></div><div className="metric-card warning-metric"><span>Overdue</span><strong>{stats.overdue}</strong><small>Incomplete past finish date</small></div></section>

    <section className="overview-grid">
      <div className="overview-card timeline-preview"><div className="card-title-row"><div><span className="section-kicker">SCHEDULE</span><h2>{schedule?.name ?? "No schedule"}</h2></div>{schedule && <Link to={`/projects/${project.id}/schedule/${schedule.id}`}>Open →</Link>}</div><div className="schedule-visual"><div className="schedule-axis"><span>Plan</span><span>Progress</span><span>Today</span></div>{activities.slice(0, 8).map((a, i) => <div className="mini-gantt-row" key={a.id}><span title={a.name}>{a.name}</span><div className="mini-gantt-track"><i style={{ left: `${(i * 9) % 55}%`, width: `${25 + (i % 4) * 9}%` }}><b style={{ width: `${Math.min(100, a.percentComplete)}%` }}/></i></div></div>)}</div></div>
      <div className="overview-card"><div className="card-title-row"><div><span className="section-kicker">PROJECT HEALTH</span><h2>At a glance</h2></div><span className="health-dot">●</span></div><div className="health-list"><div><span>Schedule coverage</span><b>{stats.dated.length ? "Good" : "Needs dates"}</b></div><div><span>Current version</span><b>{schedule ? `v${schedule.currentVersion}` : "—"}</b></div><div><span>Planning horizon</span><b>{stats.dated.length ? `${dateFmt.format(new Date(Math.min(...stats.dated.map(a => new Date(a.startDate || a.finishDate!).getTime()))))}` : "—"}</b></div><div><span>Critical activities</span><b>{stats.critical ? "Attention" : "None flagged"}</b></div></div><div className="health-note">Keep schedule dates and progress aligned with field updates to maintain a reliable forecast.</div></div>
    </section>
  </main>;
}
