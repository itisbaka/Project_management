import type { CSSProperties } from "react";

interface ScheduleSummary {
  id: string;
  name: string;
  currentVersion: number;
  updatedAt: string;
  project?: { id: string; name: string };
}

interface SchedulerHeaderProps {
  schedule: ScheduleSummary | null;
  activityCount: number;
  completedCount: number;
  averageProgress: number;
}

export type SchedulerViewMode = "split" | "list" | "gantt";

function formatDate(value?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export default function SchedulerHeader({ schedule, activityCount, completedCount, averageProgress }: SchedulerHeaderProps) {
  const projectName = schedule?.project?.name?.replace(/^\d+\s*[-–]\s*/, "") ?? "Yula Globus Neo";
  const progress = Math.round(Math.min(100, Math.max(0, averageProgress)));
  const remaining = Math.max(0, activityCount - completedCount);

  return (
    <header className="scheduler-header">
      <div className="scheduler-header-top">
        <div className="scheduler-heading">
          <button type="button" className="back-button" onClick={() => window.history.back()} title="Back">←</button>
          <div className="scheduler-heading-copy">
            <div className="scheduler-breadcrumb"><span>Schedule</span><span>/</span><span>{schedule?.name ?? "Construction Schedule"}</span></div>
            <div className="scheduler-title-row"><h1>{projectName}</h1><span className="live-schedule-badge"><span className="live-dot" />Live schedule</span></div>
          </div>
        </div>
        <div className="scheduler-header-actions">
          <button type="button" className="scheduler-icon-action" title="Refresh" onClick={() => window.location.reload()}>⟳</button>
          <button type="button" className="secondary-action">⚙ Configure</button>
          <button type="button" className="primary-action"><span>+</span>Add</button>
        </div>
      </div>

      <div className="scheduler-kpi-grid">
        <div className="scheduler-kpi-card"><div className="kpi-icon kpi-purple">◷</div><div className="kpi-content"><span>Last updated</span><strong>{formatDate(schedule?.updatedAt)}</strong><small>Current schedule</small></div></div>
        <div className="scheduler-kpi-card"><div className="kpi-icon kpi-green">∿</div><div className="kpi-content"><span>Status</span><strong className="kpi-green-text">Active</strong><small>Baseline schedule</small></div></div>
        <div className="scheduler-kpi-card"><div className="kpi-icon kpi-blue">♙</div><div className="kpi-content"><span>Version</span><strong>R{schedule?.currentVersion ?? 0} Baseline</strong><small>Current baseline</small></div></div>
        <div className="scheduler-kpi-card"><div className="kpi-icon kpi-blue">▤</div><div className="kpi-content"><span>Total activities</span><strong>{activityCount.toLocaleString()}</strong><small>Summary &amp; task work items</small></div></div>
        <div className="scheduler-kpi-card scheduler-progress-card"><div className="progress-ring" style={{ "--progress": `${progress * 3.6}deg` } as CSSProperties & { "--progress": string }}><div className="progress-ring-inner"><strong>{progress}%</strong></div></div><div className="kpi-content"><span>% complete</span><strong>{completedCount.toLocaleString()} completed</strong><small>{remaining.toLocaleString()} remaining</small></div></div>
      </div>
    </header>
  );
}
