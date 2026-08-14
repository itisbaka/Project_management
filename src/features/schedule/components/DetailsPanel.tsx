import { useEffect, useState, type ReactNode } from "react";
import { FolderTree, Link2, Trash2, X } from "lucide-react";
import { ActivityStatus, DependencyType, type Activity, type ActivityComment, type ActivityDependency, type ActivityHistory, type ActivityRollup } from "../../../types/domain";
import { derivedDuration, fmtDateTime, formatLagDays } from "../utils/dates";
import { getAncestorIds, getDescendantIds } from "../utils/hierarchy";
import { predecessorsOf, successorsOf } from "../utils/dependencies";
import { validateActivityFields } from "../utils/validation";
import { StatusPill } from "./StatusPill";

type Tab = "general" | "deps" | "comments" | "history";

export function DetailsPanel({
  activity,
  activities,
  dependencies,
  comments,
  history,
  rollups,
  canEdit,
  canProgress,
  canDeps,
  canComment,
  canHistory,
  canDelete,
  onClose,
  onUpdate,
  onAddDependency,
  onRemoveDependency,
  onAddComment,
  onRequestDelete,
}: {
  activity: Activity;
  activities: Activity[];
  dependencies: ActivityDependency[];
  comments: ActivityComment[];
  history: ActivityHistory[];
  rollups: Record<string, ActivityRollup>;
  canEdit: boolean;
  canProgress: boolean;
  canDeps: boolean;
  canComment: boolean;
  canHistory: boolean;
  canDelete: boolean;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<Activity>) => string | null | Promise<string | null>;
  onAddDependency: (
    predId: string,
    options?: { type?: ActivityDependency["type"]; lag_days?: number },
  ) => string | null | Promise<string | null>;
  onRemoveDependency: (predId: string) => string | null | Promise<string | null>;
  onAddComment: (body: string) => string | null | Promise<string | null>;
  onRequestDelete: () => void;
}) {
  const [tab, setTab] = useState<Tab>("general");
  const [localName, setLocalName] = useState(activity.name);
  const [commentText, setCommentText] = useState("");
  const [predPick, setPredPick] = useState("");
  const [depType, setDepType] = useState<ActivityDependency["type"]>(DependencyType.FS);
  const [lagDays, setLagDays] = useState("0");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLocalName(activity.name);
    setError(null);
  }, [activity.id, activity.name]);

  const r = rollups[activity.id];
  const leaf = r?.isLeaf ?? true;
  const duration = leaf
    ? derivedDuration(activity.start_date, activity.finish_date, activity.is_milestone)
    : r.duration;
  const remaining = Math.max(0, Math.round((duration * (100 - (r?.percent ?? 0))) / 100));
  const preds = predecessorsOf(dependencies, activity.id);
  const succDeps = successorsOf(dependencies, activity.id);

  const candidatePreds = activities.filter(
    (a) =>
      a.id !== activity.id &&
      !getDescendantIds(activities, activity.id).includes(a.id) &&
      !getAncestorIds(activities, activity.id).includes(a.id) &&
      !preds.some((p) => p.predecessor_activity_id === a.id),
  );

  const parentOptions = activities.filter(
    (a) => a.id !== activity.id && !getDescendantIds(activities, activity.id).includes(a.id),
  );

  const inputCls =
    "w-full rounded-md border border-line px-2.5 py-1.5 text-sm disabled:bg-elevated disabled:text-ink-secondary";
  const readOnlyHint = !leaf ? "Rolled up — not editable" : !canEdit ? "Permission restricted" : null;

  async function apply(patch: Partial<Activity>) {
    const next = { ...activity, ...patch };
    if (next.is_milestone) next.finish_date = next.start_date;
    const err = validateActivityFields({
      name: next.name,
      start_date: next.start_date,
      finish_date: next.finish_date,
      percent_complete: next.percent_complete,
      status: next.status,
      is_milestone: next.is_milestone,
      planned_start: next.planned_start,
      planned_finish: next.planned_finish,
      actual_start: next.actual_start,
      actual_finish: next.actual_finish,
    });
    if (err) {
      setError(err);
      return;
    }
    const result = await onUpdate(activity.id, patch);
    setError(result);
  }

  const tabs: { k: Tab; label: string; show: boolean }[] = [
    { k: "general", label: "General", show: true },
    { k: "deps", label: "Dependencies", show: true },
    { k: "comments", label: "Comments", show: true },
    { k: "history", label: "History", show: canHistory },
  ];

  return (
    <div className="flex h-full w-full flex-col border-l border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-ink-muted">{activity.code}</p>
          <input
            value={localName}
            disabled={!canEdit}
            onChange={(e) => setLocalName(e.target.value)}
            onBlur={() => localName.trim() && apply({ name: localName.trim() })}
            className="w-full rounded px-1 text-sm font-semibold text-ink focus:outline-none focus:ring-1 focus:ring-line disabled:bg-transparent"
          />
        </div>
        <button type="button" onClick={onClose} className="ml-2 shrink-0 text-ink-muted hover:text-ink-secondary">
          <X size={16} />
        </button>
      </div>

      <div className="flex border-b border-line-soft text-xs">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              className={
                "-mb-px border-b-2 px-3.5 py-2.5 font-medium " +
                (tab === t.k ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink-secondary")
              }
            >
              {t.label}
            </button>
          ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {error && <p className="mb-3 text-sm text-danger">{error}</p>}

        {tab === "general" && r && (
          <>
            {!leaf && (
              <div className="mb-3 flex gap-1.5 rounded-md border border-line bg-elevated px-2.5 py-2 text-xs text-ink-secondary">
                <FolderTree size={13} className="mt-0.5 shrink-0" />
                Group activity — start, finish, % complete and status are rolled up from sub-activities (demo assumption; OQ-003).
              </div>
            )}
            {readOnlyHint && leaf && !canEdit && (
              <p className="mb-3 text-xs text-ink-muted">Read-only for your demo role.</p>
            )}
            <Field label="Parent">
              <select
                disabled={!canEdit}
                value={activity.parent_id ?? ""}
                className={inputCls + " bg-surface"}
                onChange={(e) => apply({ parent_id: e.target.value || null })}
              >
                <option value="">— Root —</option>
                {parentOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Current / forecast</p>
            <p className="mb-2 text-[11px] text-ink-muted">Used by the Gantt, rollups, and duration.</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start date">
                <input
                  type="date"
                  disabled={!leaf || !canEdit}
                  value={r.start}
                  className={inputCls}
                  onChange={(e) => apply({ start_date: e.target.value, ...(activity.is_milestone ? { finish_date: e.target.value } : {}) })}
                />
              </Field>
              <Field label="Finish date">
                <input
                  type="date"
                  disabled={!leaf || activity.is_milestone || !canEdit}
                  value={r.finish}
                  className={inputCls}
                  onChange={(e) => apply({ finish_date: e.target.value })}
                />
              </Field>
            </div>
            {leaf && (
              <>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Planning reference</p>
                <p className="mb-2 text-[11px] text-ink-muted">
                  Planned dates are for planning reference and do not affect the current schedule. They are not a baseline.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Planned start">
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={activity.planned_start ?? ""}
                      className={inputCls}
                      onChange={(e) => apply({ planned_start: e.target.value || null })}
                    />
                  </Field>
                  <Field label="Planned finish">
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={activity.planned_finish ?? ""}
                      className={inputCls}
                      onChange={(e) => apply({ planned_finish: e.target.value || null })}
                    />
                  </Field>
                </div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Actual</p>
                <p className="mb-2 text-[11px] text-ink-muted">Site dates when known. Not filled from percent complete.</p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Actual start">
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={activity.actual_start ?? ""}
                      className={inputCls}
                      onChange={(e) => apply({ actual_start: e.target.value || null })}
                    />
                  </Field>
                  <Field label="Actual finish">
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={activity.actual_finish ?? ""}
                      className={inputCls}
                      onChange={(e) => apply({ actual_finish: e.target.value || null })}
                    />
                  </Field>
                </div>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Duration (derived)">
                <div className="rounded-md border border-line-soft bg-elevated px-2.5 py-1.5 text-sm text-ink">
                  {activity.is_milestone ? "0 days (milestone)" : `${duration} day${duration === 1 ? "" : "s"}`}
                </div>
              </Field>
              <Field label="Remaining (derived)">
                <div className="rounded-md border border-line-soft bg-elevated px-2.5 py-1.5 text-sm text-ink">
                  {activity.is_milestone ? "—" : `${remaining} day${remaining === 1 ? "" : "s"}`}
                </div>
              </Field>
            </div>
            <Field label="% Complete">
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  disabled={!leaf || !canProgress}
                  value={r.percent}
                  onChange={(e) => apply({ percent_complete: Number(e.target.value) })}
                  className="flex-1 disabled:opacity-40"
                />
                <span className="w-10 text-right font-mono text-sm text-ink">{r.percent}%</span>
              </div>
            </Field>
            <Field label="Status">
              {leaf && canProgress ? (
                <select
                  value={activity.status}
                  className={inputCls + " bg-surface"}
                  onChange={(e) => apply({ status: e.target.value as Activity["status"] })}
                >
                  {Object.values(ActivityStatus).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              ) : (
                <StatusPill status={r.status} />
              )}
            </Field>
            <Field label="Milestone">
              {!leaf ? (
                <p className="text-sm text-ink-secondary">Group activities cannot be milestones.</p>
              ) : (
                <label className="flex items-center gap-2 text-sm text-ink-secondary">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={activity.is_milestone}
                    onChange={(e) =>
                      apply({
                        is_milestone: e.target.checked,
                        finish_date: e.target.checked ? activity.start_date : activity.finish_date,
                      })
                    }
                  />
                  Zero-duration milestone
                </label>
              )}
            </Field>
            <Field label="Critical (manual MVP flag — not CPM)">
              {leaf && canEdit ? (
                <label className="flex items-center gap-2 text-sm text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={activity.is_critical}
                    onChange={(e) => apply({ is_critical: e.target.checked })}
                  />
                  Marked critical manually
                </label>
              ) : (
                <span className="text-sm text-ink-secondary">{r.isCritical ? "Yes — contains or is marked critical" : "No"}</span>
              )}
            </Field>
            {canDelete && (
              <button
                type="button"
                onClick={onRequestDelete}
                className="mt-2 text-sm text-danger hover:underline"
              >
                Delete activity…
              </button>
            )}
          </>
        )}

        {tab === "deps" && (
          <>
            <div className="mb-5">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Predecessors</h4>
              {preds.length === 0 && <p className="mb-2 text-sm text-ink-muted">None</p>}
              <div className="mb-2 space-y-1.5">
                {preds.map((p) => {
                  const pa = activities.find((a) => a.id === p.predecessor_activity_id);
                  if (!pa) return null;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-md border border-line-soft bg-elevated px-2.5 py-1.5 text-sm"
                    >
                      <span className="min-w-0 text-ink">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <Link2 size={12} className="shrink-0 text-ink-muted" />
                          <span className="truncate">{pa.name}</span>
                        </span>
                        <span className="ml-5 font-mono text-xs text-ink-secondary">
                          {p.type} · {formatLagDays(p.lag_days)}
                        </span>
                      </span>
                      {canDeps && (
                        <button
                          type="button"
                          onClick={() => void Promise.resolve(onRemoveDependency(p.predecessor_activity_id)).then(setError)}
                          className="shrink-0 text-ink-muted hover:text-danger"
                          title="Remove dependency"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {canDeps ? (
                <div className="space-y-1.5">
                  <select
                    value={predPick}
                    onChange={(e) => setPredPick(e.target.value)}
                    className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-xs"
                  >
                    <option value="">Add predecessor…</option>
                    {candidatePreds.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-1.5">
                    <select
                      value={depType}
                      onChange={(e) => setDepType(e.target.value as ActivityDependency["type"])}
                      className="rounded-md border border-line bg-surface px-2 py-1.5 text-xs"
                    >
                      {Object.values(DependencyType).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step={1}
                      value={lagDays}
                      onChange={(e) => setLagDays(e.target.value)}
                      title="Lag in calendar days. Negative is lead. Does not auto-move dates."
                      className="w-20 rounded-md border border-line px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!predPick}
                      onClick={() => {
                        const lag = Number(lagDays);
                        void Promise.resolve(
                          onAddDependency(predPick, { type: depType, lag_days: Number.isFinite(lag) ? lag : NaN }),
                        ).then((err) => {
                          setError(err);
                          if (!err) {
                            setPredPick("");
                            setDepType(DependencyType.FS);
                            setLagDays("0");
                          }
                        });
                      }}
                      className="rounded bg-ink px-2.5 py-1.5 text-xs text-white disabled:opacity-30"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">Permission restricted — dependencies are read-only.</p>
              )}
              <p className="mt-1.5 text-xs text-ink-muted">
                One relationship per pair. Type and lag are stored only — they do not move activity dates. Circular links are blocked.
              </p>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Successors</h4>
              {succDeps.length === 0 && <p className="text-sm text-ink-muted">None</p>}
              <div className="space-y-1.5">
                {succDeps.map((d) => {
                  const s = activities.find((a) => a.id === d.successor_activity_id);
                  if (!s) return null;
                  return (
                    <div
                      key={d.id}
                      className="rounded-md border border-line-soft bg-elevated px-2.5 py-1.5 text-sm text-ink"
                    >
                      <span className="flex items-center gap-1.5">
                        <Link2 size={12} className="text-ink-muted" />
                        {s.name}
                      </span>
                      <span className="ml-5 font-mono text-xs text-ink-secondary">
                        {d.type} · {formatLagDays(d.lag_days)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === "comments" && (
          <>
            <div className="mb-4 space-y-3">
              {comments.length === 0 && <p className="text-sm text-ink-muted">No comments yet.</p>}
              {comments.map((c) => (
                <div key={c.id} className="rounded-md border border-line-soft bg-elevated px-3 py-2">
                  <div className="mb-1 flex justify-between text-xs text-ink-muted">
                    <span className="font-medium text-ink-secondary">{c.author_name}</span>
                    <span>{fmtDateTime(c.created_at)}</span>
                  </div>
                  <p className="text-sm text-ink">{c.body}</p>
                </div>
              ))}
            </div>
            {canComment ? (
              <div className="flex gap-1.5">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add an update…"
                  className="flex-1 rounded-md border border-line px-2.5 py-1.5 text-sm"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && commentText.trim()) {
                      void Promise.resolve(onAddComment(commentText.trim())).then((err) => {
                        setError(err);
                        if (!err) setCommentText("");
                      });
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={!commentText.trim()}
                  onClick={() => {
                    void Promise.resolve(onAddComment(commentText.trim())).then((err) => {
                      setError(err);
                      if (!err) setCommentText("");
                    });
                  }}
                  className="rounded-md bg-ink px-2.5 py-1.5 text-xs text-white disabled:opacity-30"
                >
                  Post
                </button>
              </div>
            ) : (
              <p className="text-xs text-ink-muted">Permission restricted — comments are read-only.</p>
            )}
          </>
        )}

        {tab === "history" && (
          <div className="space-y-3">
            {history.length === 0 && <p className="text-sm text-ink-muted">No history records.</p>}
            {[...history].reverse().map((h) => (
              <div key={h.id} className="border-b border-line-soft pb-3 last:border-0">
                <p className="text-xs text-ink-muted">{fmtDateTime(h.created_at)}</p>
                <p className="text-sm font-medium text-ink">{h.user_name}</p>
                <p className="text-sm text-ink">{labelAction(h.action)}</p>
                {(h.old_value || h.new_value) && (
                  <p className="font-mono text-xs text-ink-secondary">
                    {h.old_value ?? "—"} → {h.new_value ?? "—"}
                  </p>
                )}
                {h.reason && <p className="text-xs text-ink-secondary">Reason: {h.reason}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</label>
      {children}
    </div>
  );
}

function labelAction(action: string): string {
  const map: Record<string, string> = {
    "activity.created": "Activity created",
    "activity.edited": "Activity edited",
    "activity.deleted": "Activity deleted",
    "activity.restored": "Activity restored",
    "progress.changed": "Progress changed",
    "status.changed": "Status changed",
    "dates.changed": "Date changed",
    "parent.changed": "Parent changed",
    "dependency.added": "Dependency added",
    "dependency.removed": "Dependency removed",
    "comment.added": "Comment added",
  };
  return map[action] ?? action;
}
