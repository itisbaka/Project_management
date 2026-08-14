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
    <div className="flex h-full flex-col bg-surface">
      <div className="shrink-0 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-ink-muted">
              Schedule <span className="text-ink-muted">/</span> {project.name}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-semibold text-ink">{schedule.name}</h1>
              <span className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-xs text-ink-secondary">
                {schedule.version}
              </span>
              {dirty ? (
                <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">Unsaved working changes</span>
              ) : (
                <span className="rounded bg-elevated px-2 py-0.5 text-[11px] text-ink-muted">Working state matches current version</span>
              )}
            </div>
            <p className="text-xs text-ink-secondary">
              Created by <span className="text-ink">{platform.state.users.find((u) => u.id === project.created_by)?.name ?? project.created_by}</span>
              {" · "}Data date <span className="text-ink">{fmtShort(schedule.data_date)}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              title="Coming soon"
              className="rounded-md border border-line px-2.5 py-1.5 text-sm text-ink-muted"
            >
              Compare
            </button>
            <button
              type="button"
              title="Coming soon"
              className="rounded-md border border-line px-2.5 py-1.5 text-sm text-ink-muted"
            >
              Share
            </button>
            <button
              type="button"
              disabled={!canCommit}
              title={
                canCommit
                  ? undefined
                  : "You do not have permission to update the schedule."
              }
              onClick={() => {
                if (!canCommit) return;
                void platform.commitSchedule(schedule.id).then((r) => {
                  if (r.ok) {
                    showToast(
                      "success",
                      dirty
                        ? "Working changes committed as a new schedule version."
                        : "Schedule is already up to date.",
                    );
                  } else showToast("error", r.error);
                });
              }}
              className={
                canCommit
                  ? "flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-sm font-medium text-white hover:bg-ink-hover"
                  : "flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-sm text-ink-muted"
              }
            >
              <RefreshCw size={14} /> Update Schedule
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-ink-secondary">
          <span>
            Start <b className="font-medium text-ink">{fmtShort(project.start_date)}</b>
          </span>
          <span>
            Finish <b className="font-medium text-ink">{fmtShort(project.finish_date)}</b>
          </span>
          <span className="flex items-center gap-1.5">
            Overall
            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-elevated">
              <span className="block h-full bg-ink" style={{ width: progress + "%" }} />
            </span>
            <b className="font-medium text-ink">{progress}%</b>
          </span>
          <span>
            Last committed{" "}
            <b className="font-medium text-ink">{fmtDateTime(schedule.last_committed_at)}</b>
          </span>
        </div>
        <p className="mt-2 text-[11px] text-ink-muted">
          Parent progress is a DEMO ASSUMPTION (duration-weighted child roll-up). Final formula is BUSINESS DECISION / OQ-003. Update Schedule creates a ScheduleVersion picture — not a CPM engine and not database persistence.
        </p>
        <VersionHistoryPanel scheduleId={schedule.id} />
      </div>

      {platform.can("activity.restore", project.id) && deleted.length > 0 && (
        <div className="shrink-0 border-b border-amber-100 bg-amber-50 px-5 py-2">
          <p className="mb-1.5 text-xs font-medium text-amber-900">Soft-deleted activities (not in the active schedule)</p>
          <div className="space-y-1">
            {deleted.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 text-xs text-amber-900">
                <span className="truncate">
                  {a.code} · {a.name}
                  {a.deletion_reason ? ` — ${a.deletion_reason}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void platform.restoreActivity(a.id).then((r) => {
                      if (r.ok) showToast("success", "Activity restored. Dependencies were not recreated.");
                      else showToast("error", r.error);
                    });
                  }}
                  className="shrink-0 rounded border border-amber-300 bg-white px-2 py-0.5 text-amber-900 hover:bg-amber-100"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex shrink-0 flex-col gap-2 border-b border-line-soft px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities"
              className="w-52 rounded-md border border-line py-1.5 pl-8 pr-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ink"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-ink-secondary"
          >
            <option>All</option>
            {Object.values(ActivityStatus).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {platform.can("activity.create", project.id) ? (
            <button
              type="button"
              onClick={() => setAddModal(true)}
              className="ml-1 flex items-center gap-1.5 rounded-md bg-ink px-2.5 py-1.5 text-sm font-medium text-white hover:bg-ink-hover"
            >
              <Plus size={14} /> Add Activity
            </button>
          ) : (
            <button type="button" disabled className="ml-1 rounded-md border border-line px-2.5 py-1.5 text-sm text-ink-muted">
              Add Activity
            </button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (scrollRef.current) scrollRef.current.scrollLeft = Math.max(0, todayLeft - 200);
            }}
            className="flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-sm text-ink-secondary hover:bg-elevated"
          >
            <Calendar size={13} /> Today
          </button>
          <div className="flex overflow-hidden rounded-md border border-line">
            <button
              type="button"
              onClick={() => setZoom(Math.max(0, Math.min(ZOOM_LEVELS.length - 1, zoom + 1)))}
              className="border-r border-line px-2 py-1.5 text-ink-secondary hover:bg-elevated"
            >
              −
            </button>
            <span className="w-16 px-2.5 text-center text-xs font-medium text-ink-secondary">{ZOOM_LEVELS[zoom].label}</span>
            <button
              type="button"
              onClick={() => setZoom(Math.max(0, Math.min(ZOOM_LEVELS.length - 1, zoom - 1)))}
              className="border-l border-line px-2 py-1.5 text-ink-secondary hover:bg-elevated"
            >
              +
            </button>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-h-[220px] min-w-0 flex-1 flex-col border-b border-line-soft lg:border-b-0 lg:border-r">
          <div ref={scrollRef} className="relative flex-1 overflow-auto bg-elevated/40">
            <div style={{ width: LEFT_WIDTH + timelineWidth, minWidth: "100%" }}>
              <div className="sticky top-0 z-20 flex border-b border-line bg-elevated" style={{ height: 40 }}>
                <div className="sticky left-0 z-20 flex border-r border-line bg-elevated text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  <div className="px-2 py-2.5" style={{ width: LEFT_COLW.id }}>ID</div>
                  <div className="px-2 py-2.5" style={{ width: LEFT_COLW.name }}>Activity</div>
                  <div className="px-2 py-2.5" style={{ width: LEFT_COLW.start }}>Start</div>
                  <div className="px-2 py-2.5" style={{ width: LEFT_COLW.finish }}>Finish</div>
                  <div className="px-2 py-2.5 text-right" style={{ width: LEFT_COLW.pct }}>%</div>
                </div>
                <div className="relative flex" style={{ width: timelineWidth }}>
                  {months.map((m, i) => (
                    <div
                      key={i}
                      className="truncate border-r border-line-soft px-2 py-2.5 text-[11px] font-medium text-ink-secondary"
                      style={{ width: m.days * dayWidth }}
                    >
                      {m.label}
                    </div>
                  ))}
                </div>
              </div>

              {visibleRows.map(({ activity: a, depth }) => {
                const r = rollups[a.id];
                if (!r) return null;
                const hasKids = getChildren(activities, a.id).length > 0;
                const isSelected = selectedId === a.id;
                const rowBg = isSelected ? "bg-selection" : hasKids ? "bg-surface hover:bg-elevated" : "bg-surface hover:bg-elevated";
                return (
                  <div
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className={"group flex cursor-pointer border-b border-line-soft " + rowBg}
                    style={{ height: ROW_H }}
                  >
                    <div className={"sticky left-0 z-10 flex items-center border-r border-line " + (isSelected ? "bg-selection" : hasKids ? "bg-elevated group-hover:bg-elevated" : "bg-surface group-hover:bg-elevated")}>
                      <div className="truncate px-2 font-mono text-[11px] text-ink-muted" style={{ width: LEFT_COLW.id }}>{a.code}</div>
                      <div className="flex min-w-0 items-center gap-1 pr-2 text-[13px] text-ink" style={{ width: LEFT_COLW.name, paddingLeft: 8 + depth * 18 }}>
                        {hasKids ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpanded((prev) => {
                                const next = new Set(prev);
                                if (next.has(a.id)) next.delete(a.id);
                                else next.add(a.id);
                                return next;
                              });
                            }}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-surface hover:text-ink"
                          >
                            {expanded.has(a.id) ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          </button>
                        ) : (
                          <span className="shrink-0" style={{ width: 20 }} />
                        )}
                        {a.is_milestone && <Flag size={11} className="shrink-0 text-ink-muted" />}
                        <span className={"truncate " + (hasKids ? "font-semibold" : "")}>{a.name}</span>
                      </div>
                      <div className="truncate px-2 font-mono text-[11px] text-ink-secondary" style={{ width: LEFT_COLW.start }}>{fmtShort(r.start)}</div>
                      <div className="truncate px-2 font-mono text-[11px] text-ink-secondary" style={{ width: LEFT_COLW.finish }}>{fmtShort(r.finish)}</div>
                      <div className="px-2 text-right font-mono text-[11px] text-ink-secondary" style={{ width: LEFT_COLW.pct }}>{r.percent}%</div>
                    </div>
                    <div className="relative border-l border-transparent" style={{ width: timelineWidth }}>
                      {months.map((m, i) => (
                        <div
                          key={i}
                          className="pointer-events-none absolute top-0 bottom-0 border-r border-line-soft"
                          style={{ left: months.slice(0, i).reduce((s, x) => s + x.days, 0) * dayWidth, width: m.days * dayWidth }}
                        />
                      ))}
                      <GanttBar r={r} timelineStart={timelineStart} dayWidth={dayWidth} isMilestone={a.is_milestone} isGroup={hasKids} />
                    </div>
                  </div>
                );
              })}

              <div
                className="pointer-events-none absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-danger"
                style={{ left: LEFT_WIDTH + todayLeft, opacity: 0.7 }}
              >
                <span className="absolute top-1 -translate-x-1/2 rounded bg-danger px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-white">
                  Today
                </span>
              </div>
            </div>
          </div>
        </div>

        {selected && (
          <div className="max-h-[46vh] w-full shrink-0 overflow-hidden border-t border-line lg:max-h-none lg:w-[340px] lg:border-t-0">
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
