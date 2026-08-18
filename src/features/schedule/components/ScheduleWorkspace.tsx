import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Flag,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import type { Activity, ActivityRollup, Project, Schedule } from "../../../types/domain";
import { ActivityStatus } from "../../../types/domain";
import { usePlatform } from "../../../app/PlatformProvider";
import { addDays, diffDays, fmtDateTime, fmtShort, todayStr } from "../utils/dates";
import { getChildren, getDescendantIds } from "../utils/hierarchy";
import { computeRollups, overallProgress } from "../utils/rollups";
import { predecessorsOf } from "../utils/dependencies";
import { AddActivityModal } from "./AddActivityModal";
import { DeleteActivityModal } from "./DeleteActivityModal";
import { DetailsPanel } from "./DetailsPanel";
import { STATUS_STYLE } from "./StatusPill";
import { VersionHistoryPanel } from "./VersionHistoryPanel";

const ZOOM_LEVELS = [
  { key: "week", label: "Week", dayWidth: 26 },
  { key: "month", label: "Month", dayWidth: 9 },
  { key: "quarter", label: "Quarter", dayWidth: 3.4 },
];
const LEFT_COLW = { id: 66, name: 230, start: 80, finish: 80, pct: 56 };
const LEFT_WIDTH = Object.values(LEFT_COLW).reduce((a, b) => a + b, 0);
const ROW_H = 36;

function GanttBar({
  r,
  timelineStart,
  dayWidth,
  isMilestone,
  isGroup,
}: {
  r: ActivityRollup;
  timelineStart: string;
  dayWidth: number;
  isMilestone: boolean;
  isGroup: boolean;
}) {
  const left = diffDays(timelineStart, r.start) * dayWidth;
  const width = Math.max(dayWidth, Math.max(0, r.duration) * dayWidth);
  const style = STATUS_STYLE[r.status] || STATUS_STYLE[ActivityStatus.NOT_STARTED];

  if (isMilestone) {
    return (
      <div
        className="absolute top-1/2 -translate-y-1/2 rotate-45"
        style={{
          left: left - 6,
          width: 12,
          height: 12,
          background: r.status === ActivityStatus.COMPLETE ? "#059669" : "#0F172A",
        }}
        title={r.start}
      />
    );
  }

  return (
    <div
      className="absolute top-1/2 -translate-y-1/2 rounded"
      style={{
        left,
        width,
        height: isGroup ? 8 : 16,
        background: isGroup ? "#64748b" : "#e2e8f0",
        border: r.isCritical ? "1.5px solid #DC2626" : isGroup ? "1px solid #475569" : "1px solid #cbd5e1",
      }}
    >
      <div
        className="h-full rounded-l"
        style={{
          width: `${Math.min(100, r.percent)}%`,
          background: style.bar,
          borderRadius: r.percent >= 100 ? 4 : "4px 0 0 4px",
        }}
      />
    </div>
  );
}

export function ScheduleWorkspace({
  project,
  schedule,
  initialActivityId,
}: {
  project: Project;
  schedule: Schedule;
  initialActivityId?: string | null;
}) {
  const platform = usePlatform();
  const activities = platform.activitiesForSchedule(schedule.id);
  const dependencies = platform.state.dependencies.filter((d) => {
    const ids = new Set(activities.map((a) => a.id));
    return ids.has(d.predecessor_activity_id) || ids.has(d.successor_activity_id);
  });
  const [expanded, setExpanded] = useState(() => new Set(activities.filter((a) => !a.parent_id).map((a) => a.id)));
  const [selectedId, setSelectedId] = useState<string | null>(initialActivityId ?? null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState<"split" | "list" | "gantt">("split");
  const [addModal, setAddModal] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [toast, setToast] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialActivityId) setSelectedId(initialActivityId);
  }, [initialActivityId]);

  const rollups = useMemo(() => computeRollups(activities), [activities]);
  const dayWidth = ZOOM_LEVELS[zoom].dayWidth;
  const progress = overallProgress(activities, rollups);

  const matches = useCallback(
    (a: Activity) => {
      const term = search.trim().toLowerCase();
      const okSearch = !term || a.name.toLowerCase().includes(term) || a.code.toLowerCase().includes(term);
      const okStatus = statusFilter === "All" || rollups[a.id]?.status === statusFilter;
      return okSearch && okStatus;
    },
    [search, statusFilter, rollups],
  );

  const subtreeMatches = useCallback(
    (id: string) => {
      const self = activities.find((a) => a.id === id);
      return (self ? matches(self) : false) || getDescendantIds(activities, id).some((d) => {
        const act = activities.find((a) => a.id === d);
        return act ? matches(act) : false;
      });
    },
    [activities, matches],
  );

  const visibleRows = useMemo(() => {
    const isFiltering = Boolean(search.trim()) || statusFilter !== "All";
    const out: { activity: Activity; depth: number }[] = [];
    function walk(parentId: string | null, depth: number) {
      getChildren(activities, parentId).forEach((a) => {
        if (isFiltering && !subtreeMatches(a.id)) return;
        out.push({ activity: a, depth });
        const hasKids = getChildren(activities, a.id).length > 0;
        if (hasKids && (expanded.has(a.id) || isFiltering)) walk(a.id, depth + 1);
      });
    }
    walk(null, 0);
    return out;
  }, [activities, expanded, search, statusFilter, subtreeMatches]);

  const roots = getChildren(activities, null);
  const timelineStart = useMemo(() => {
    const starts = roots.map((r) => rollups[r.id]?.start).filter(Boolean) as string[];
    const min = starts.reduce((m, s) => (s < m ? s : m), starts[0] || todayStr());
    return addDays(min, -10);
  }, [roots, rollups]);
  const timelineEnd = useMemo(() => {
    const finishes = roots.map((r) => rollups[r.id]?.finish).filter(Boolean) as string[];
    const max = finishes.reduce((m, s) => (s > m ? s : m), finishes[0] || todayStr());
    return addDays(max, 12);
  }, [roots, rollups]);
  const totalDays = Math.max(30, diffDays(timelineStart, timelineEnd));
  const timelineWidth = totalDays * dayWidth;
  const todayLeft = diffDays(timelineStart, todayStr()) * dayWidth;

  const months = useMemo(() => {
    const out: { label: string; days: number }[] = [];
    let cur = new Date(timelineStart + "T00:00:00");
    cur = new Date(cur.getFullYear(), cur.getMonth(), 1);
    const end = new Date(timelineEnd + "T00:00:00");
    while (cur <= end) {
      const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      const segStart = cur < new Date(timelineStart + "T00:00:00") ? new Date(timelineStart + "T00:00:00") : cur;
      const segEnd = next > end ? end : next;
      const days = Math.max(1, Math.round((segEnd.getTime() - segStart.getTime()) / 86400000));
      out.push({ label: cur.toLocaleDateString("en-GB", { month: "short", year: "numeric" }), days });
      cur = next;
    }
    return out;
  }, [timelineStart, timelineEnd]);

  const selected = activities.find((a) => a.id === selectedId) || null;
  const selectedComments = selected
    ? platform.state.comments.filter((c) => c.activity_id === selected.id)
    : [];
  const selectedHistory = selected
    ? platform.state.history.filter((h) => h.activity_id === selected.id)
    : [];

  function showToast(type: "error" | "success", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 2800);
  }

  async function errOf(r: Promise<{ ok: true } | { ok: false; error: string }>): Promise<string | null> {
    const result = await r;
    return result.ok ? null : result.error;
  }

  const dirty = platform.isScheduleDirty(schedule.id);
  const canCommit =
    platform.can("activity.edit", project.id) || platform.can("activity.update_progress", project.id);
  const deleted = platform.deletedActivities(schedule.id);
  const childCount = selected ? getChildren(activities, selected.id).length : 0;
  const depCount = selected
    ? predecessorsOf(dependencies, selected.id).length +
      dependencies.filter((d) => !d.deleted_at && d.predecessor_activity_id === selected.id).length
    : 0;

  return (
    <div className="forma-scheduler flex h-full min-h-0 flex-col bg-surface">
      {/* Teammate-inspired scheduler header, adapted to the existing Vite data model */}
      <header className="scheduler-header">
        <div className="scheduler-header-top">
          <div className="scheduler-heading">
            <button type="button" className="scheduler-back-button" onClick={() => window.history.back()} title="Back">←</button>
            <div className="min-w-0">
              <div className="scheduler-breadcrumb">
                <span>Schedule</span><span>/</span><span>{project.name}</span>
              </div>
              <div className="scheduler-title-row">
                <h1 title={schedule.name}>{schedule.name}</h1>
                <span className="live-schedule-badge"><span className="live-dot" /> Live schedule</span>
              </div>
              <p className="scheduler-subtitle">
                Created by {platform.state.users.find((u) => u.id === project.created_by)?.name ?? project.created_by}
                <span> · </span>Data date <b>{fmtShort(schedule.data_date)}</b>
              </p>
            </div>
          </div>
          <div className="scheduler-header-actions">
            <button type="button" className="scheduler-icon-action" title="Refresh" onClick={() => window.location.reload()}>⟳</button>
            <button type="button" className="scheduler-secondary-action" onClick={() => setZoom((z) => z === 0 ? 2 : z - 1)}>⚙ Configure</button>
            {platform.can("activity.create", project.id) ? (
              <button type="button" className="scheduler-primary-action" onClick={() => setAddModal(true)}><span>+</span> Add</button>
            ) : (
              <button type="button" className="scheduler-secondary-action" disabled>Add</button>
            )}
          </div>
        </div>

        <div className="scheduler-kpi-grid">
          <div className="scheduler-kpi-card">
            <div className="scheduler-kpi-icon purple">▣</div>
            <div><span>Data Date</span><strong>{fmtShort(schedule.data_date)}</strong><small>Current schedule</small></div>
          </div>
          <div className="scheduler-kpi-card">
            <div className="scheduler-kpi-icon green">∿</div>
            <div><span>Status</span><strong className="green-text">Active</strong><small>{dirty ? "Unsaved changes" : "Working state current"}</small></div>
          </div>
          <div className="scheduler-kpi-card">
            <div className="scheduler-kpi-icon blue">◇</div>
            <div><span>Version</span><strong>v{schedule.version}</strong><small>Current schedule</small></div>
          </div>
          <div className="scheduler-kpi-card">
            <div className="scheduler-kpi-icon blue">▤</div>
            <div><span>Total Activities</span><strong>{activities.length.toLocaleString()}</strong><small>{activities.filter(a => getChildren(activities, a.id).length > 0).length} summary · {activities.filter(a => getChildren(activities, a.id).length === 0).length} tasks</small></div>
          </div>
          <div className="scheduler-kpi-card scheduler-progress-card">
            <div className="scheduler-progress-ring" style={{ "--progress": `${progress * 3.6}deg` } as React.CSSProperties}><div><strong>{progress}%</strong></div></div>
            <div><span>% Complete</span><strong>{activities.filter(a => (rollups[a.id]?.percent ?? 0) >= 100).length} Completed</strong><small>{Math.max(0, activities.length - activities.filter(a => (rollups[a.id]?.percent ?? 0) >= 100).length)} Remaining</small></div>
          </div>
        </div>
      </header>

      {platform.can("activity.restore", project.id) && deleted.length > 0 && (
        <div className="shrink-0 border-b border-amber-100 bg-amber-50 px-5 py-2">
          <p className="mb-1.5 text-xs font-medium text-amber-900">Soft-deleted activities (not in the active schedule)</p>
          <div className="space-y-1">
            {deleted.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 text-xs text-amber-900">
                <span className="truncate">{a.code} · {a.name}{a.deletion_reason ? ` — ${a.deletion_reason}` : ""}</span>
                <button type="button" onClick={() => void platform.restoreActivity(a.id).then((r) => r.ok ? showToast("success", "Activity restored. Dependencies were not recreated.") : showToast("error", r.error))} className="shrink-0 rounded border border-amber-300 bg-white px-2 py-0.5 text-amber-900 hover:bg-amber-100">Restore</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="scheduler-toolbar">
        <div className="scheduler-toolbar-left">
          <div className="scheduler-search">
            <Search size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search activities..." />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="scheduler-filter">
            <option>All</option>
            {Object.values(ActivityStatus).map((s) => <option key={s}>{s}</option>)}
          </select>
          <button type="button" className="scheduler-toolbar-button" onClick={() => setExpanded(new Set(activities.filter(a => getChildren(activities, a.id).length > 0).map(a => a.id)))}>Expand all</button>
          <button type="button" className="scheduler-toolbar-button" onClick={() => setExpanded(new Set())}>Collapse all</button>
        </div>
        <div className="scheduler-toolbar-right">
          <button type="button" className="scheduler-toolbar-button" onClick={() => {
            if (scrollRef.current) scrollRef.current.scrollLeft = Math.max(0, todayLeft - 180);
          }}><Calendar size={14} /> Today</button>
          <div className="scheduler-view-switch">
            {([
              ["split", "▤", "List & Gantt"],
              ["list", "☷", "List only"],
              ["gantt", "▥", "Gantt only"],
            ] as const).map(([mode, icon, label]) => (
              <button key={mode} type="button" className={viewMode === mode ? "active" : ""} onClick={() => setViewMode(mode)}><span>{icon}</span>{label}</button>
            ))}
          </div>
          <div className="scheduler-zoom">
            <button type="button" onClick={() => setZoom(Math.min(ZOOM_LEVELS.length - 1, zoom + 1))}>−</button>
            <span>{ZOOM_LEVELS[zoom].label}</span>
            <button type="button" onClick={() => setZoom(Math.max(0, zoom - 1))}>+</button>
          </div>
          <button type="button" disabled={!canCommit} className={canCommit ? "scheduler-update-button" : "scheduler-update-button disabled"} onClick={() => {
            if (!canCommit) return;
            void platform.commitSchedule(schedule.id).then((r) => r.ok ? showToast("success", dirty ? "Working changes committed as a new schedule version." : "Schedule is already up to date.") : showToast("error", r.error));
          }}><RefreshCw size={14} /> Update Schedule</button>
        </div>
      </div>

      <div className="scheduler-work-area">
        {/* Activity list */}
        {viewMode !== "gantt" && (
          <div className={`scheduler-list-pane ${viewMode === "list" ? "full-pane" : ""}`}>
            <div className="scheduler-list-header">
              <div>ID</div><div>Activity</div><div>Start</div><div>Finish</div><div>%</div>
            </div>
            <div ref={viewMode === "list" ? scrollRef : undefined} className="scheduler-list-scroll">
              {visibleRows.map(({ activity: a, depth }, index) => {
                const r = rollups[a.id];
                if (!r) return null;
                const hasKids = getChildren(activities, a.id).length > 0;
                const selectedRow = selectedId === a.id;
                return (
                  <div key={a.id} className={`scheduler-activity-row ${selectedRow ? "selected" : ""} ${hasKids ? "summary" : ""}`} onClick={() => setSelectedId(a.id)}>
                    <div className="scheduler-id">{a.code || String(index + 1)}</div>
                    <div className="scheduler-activity-name" style={{ paddingLeft: 8 + depth * 18 }}>
                      {hasKids ? <button type="button" className="scheduler-expand" onClick={(e) => { e.stopPropagation(); setExpanded(prev => { const next = new Set(prev); next.has(a.id) ? next.delete(a.id) : next.add(a.id); return next; }); }}>{expanded.has(a.id) ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}</button> : <span className="scheduler-expand-placeholder" />}
                      <span className={`scheduler-status-dot ${a.is_milestone ? "milestone" : r.percent >= 100 ? "complete" : "pending"}`} />
                      {a.is_milestone && <Flag size={12} />}
                      <span title={a.name}>{a.name}</span>
                    </div>
                    <div className="scheduler-date">{fmtShort(r.start)}</div>
                    <div className="scheduler-date">{fmtShort(r.finish)}</div>
                    <div className="scheduler-percent">{r.percent}%</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Gantt */}
        {viewMode !== "list" && (
          <div className={`scheduler-gantt-pane ${viewMode === "gantt" ? "full-pane" : ""}`}>
            <div ref={viewMode === "gantt" ? scrollRef : undefined} className="scheduler-gantt-scroll">
              <div className="scheduler-gantt-canvas" style={{ width: timelineWidth, minHeight: Math.max(1, visibleRows.length * ROW_H) }}>
                <div className="scheduler-gantt-months">
                  {months.map((m, i) => (
                    <div key={i} style={{ width: m.days * dayWidth }}>{m.label}</div>
                  ))}
                </div>
                {visibleRows.map(({ activity: a, depth }, index) => {
                  const r = rollups[a.id];
                  if (!r) return null;
                  const hasKids = getChildren(activities, a.id).length > 0;
                  const left = diffDays(timelineStart, r.start) * dayWidth;
                  const width = Math.max(dayWidth, Math.max(0, r.duration) * dayWidth);
                  const selectedRow = selectedId === a.id;
                  const isMilestone = a.is_milestone;
                  return (
                    <div key={a.id} className={`scheduler-gantt-row ${selectedRow ? "selected" : ""}`} style={{ top: 40 + index * ROW_H }} onClick={() => setSelectedId(a.id)}>
                      {months.map((m, i) => <div key={i} className="scheduler-grid-line" style={{ left: months.slice(0, i).reduce((sum, x) => sum + x.days, 0) * dayWidth }} />)}
                      {isMilestone ? (
                        <div className="scheduler-gantt-milestone" style={{ left: left - 7 }} title={a.name} />
                      ) : (
                        <div className={`scheduler-gantt-bar ${hasKids ? "summary" : ""} ${a.is_critical ? "critical" : ""}`} style={{ left, width }}>
                          <div className="scheduler-gantt-progress" style={{ width: `${Math.min(100, r.percent)}%` }} />
                          <span>{a.name}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="scheduler-today-line" style={{ left: todayLeft }}><span>Today</span></div>
              </div>
            </div>
          </div>
        )}

        {selected && (
          <div className="scheduler-details-pane">
            <DetailsPanel
              activity={selected}
              activities={activities}
              dependencies={dependencies}
              comments={selectedComments}
              history={selectedHistory}
              rollups={rollups}
              canEdit={platform.can("activity.edit", project.id)}
              canProgress={platform.can("activity.update_progress", project.id) || platform.can("activity.edit", project.id)}
              canDeps={platform.can("activity.manage_dependencies", project.id)}
              canComment={platform.can("activity.comment", project.id)}
              canHistory={platform.can("activity.view_history", project.id)}
              canDelete={platform.can("activity.delete", project.id)}
              onClose={() => setSelectedId(null)}
              onUpdate={(id, patch) => errOf(platform.updateActivity(id, patch))}
              onAddDependency={(predId, options) => errOf(platform.addDependency(selected.id, predId, options))}
              onRemoveDependency={(predId) => errOf(platform.removeDependency(selected.id, predId))}
              onAddComment={(body) => errOf(platform.addComment(selected.id, body))}
              onRequestDelete={() => setDeleteOpen(true)}
            />
          </div>
        )}
      </div>

      {addModal && (
        <AddActivityModal
          selected={selected}
          onClose={() => setAddModal(false)}
          onCreate={async (input) => {
            const r = await platform.createActivity({ ...input, schedule_id: schedule.id });
            if (!r.ok) return r.error;
            if (input.parent_id) setExpanded((prev) => new Set(prev).add(input.parent_id!));
            setSelectedId(r.data.id);
            setAddModal(false);
            return null;
          }}
        />
      )}

      {deleteOpen && selected && (
        <DeleteActivityModal
          activity={selected}
          childCount={childCount}
          dependencyCount={depCount}
          commentCount={selectedComments.length}
          onClose={() => setDeleteOpen(false)}
          onConfirm={async (reason) => {
            const r = await platform.deleteActivity(selected.id, reason);
            if (!r.ok) return r.error;
            setDeleteOpen(false);
            setSelectedId(null);
            return null;
          }}
        />
      )}

      {toast && (
        <div
          className={
            "fixed bottom-5 right-5 z-50 flex max-w-[min(100%-2rem,24rem)] items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium text-white " +
            (toast.type === "error" ? "bg-danger" : "bg-ink")
          }
        >
          {toast.type === "error" ? <AlertTriangle size={15} /> : <Check size={15} />}
          {toast.text}
        </div>
      )}
    </div>
  );
}
