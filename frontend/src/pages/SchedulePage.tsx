import { Link, useParams } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import { useEffect, useMemo, useState } from "react";

type Schedule = { id: string; projectId: string; name: string; currentVersion: number; createdAt: string; updatedAt: string; _count: { activities: number } };

export default function SchedulePage() {
  const { projectId = "895399" } = useParams();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => schedules.filter(s => `${s.name} ${s.id}`.toLowerCase().includes(query.toLowerCase())), [schedules, query]);

  useEffect(() => {
    apiFetch(`/api/projects/${projectId}/schedules`).then(async r => {
      if (!r.ok) throw new Error();
      const json = await r.json();
      setSchedules(json.data?.schedules ?? []);
    }).catch(() => setSchedules([])).finally(() => setLoading(false));
  }, [projectId]);

  return <main className="schedule-home modern-schedule-list">
    <section className="schedule-page-header modern-page-header"><div><div className="breadcrumb">Project <span>/</span> Schedule</div><h1>Schedules</h1><p>Plan, monitor and review the construction timeline from one workspace.</p></div><div className="header-stat"><span>Schedules</span><strong>{schedules.length}</strong></div></section>
    <section className="schedule-toolbar modern-schedule-toolbar"><div className="search-shell"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search schedules…" /></div><div className="toolbar-spacer"/><span className="toolbar-caption">{filtered.length} result{filtered.length === 1 ? "" : "s"}</span></section>
    <section className="schedule-section modern-schedule-section"><div className="section-heading"><div><span className="section-kicker">TIMELINES</span><h2>Project schedules</h2><p>Versioned construction planning data from the active project.</p></div></div>
      {loading ? <div className="schedule-card skeleton-card"/> : filtered.length === 0 ? <div className="empty-state"><div className="empty-icon">◫</div><h3>No schedules found</h3><p>Try another search or add a schedule from your planning workflow.</p></div> : <div className="schedule-list">{filtered.map((schedule, index) => <Link key={schedule.id} to={`/projects/${projectId}/schedule/${schedule.id}`} className="modern-schedule-card"><div className="schedule-thumb"><div className="thumb-top"><i/><i/><i/></div><div className="thumb-lines"><b/><b/><b/><b/><b/></div><div className="thumb-bars"><i/><i/><i/></div><span>v{schedule.currentVersion}</span></div><div className="schedule-card-content"><div className="schedule-type-row"><span className="status-pill active">ACTIVE</span><span className="schedule-id">{schedule.id.slice(0, 8)}</span></div><h3>{schedule.name}</h3><p>Construction schedule · {schedule._count.activities.toLocaleString()} activities</p><div className="schedule-card-meta"><span>Updated {new Date(schedule.updatedAt).toLocaleDateString()}</span><span>Version {schedule.currentVersion}</span></div></div><div className="schedule-open">Open <b>→</b></div></Link>)}</div>}
    </section>
    <section className="schedule-insight"><div><span className="section-kicker">PLANNING NOTE</span><h2>One source of truth for the field.</h2><p>Use the scheduler to inspect activity hierarchy, dates, progress, critical work and dependencies without leaving the project workspace.</p></div><div className="insight-mark">◫</div></section>
  </main>;
}
