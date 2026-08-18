import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  FileStack,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { usePlatform } from "../app/PlatformProvider";

type ActivityForm = {
  code: string;
  name: string;
  durationDays: string;
  isMilestone: boolean;
  isCritical: boolean;
};

const emptyForm: ActivityForm = {
  code: "",
  name: "",
  durationDays: "",
  isMilestone: false,
  isCritical: false,
};

export function ProjectTemplateDetailPage() {
  const { templateId } = useParams<{ templateId: string }>();

  const {
    templates: getTemplates,
    templateSchedules: getTemplateSchedules,
    templateActivities: getTemplateActivities,
    createTemplateActivity,
    updateTemplateActivity,
    deleteTemplateActivity,
  } = usePlatform();

  const templates = getTemplates();
  const schedules = getTemplateSchedules();
  const activities = getTemplateActivities();

  const template = templates.find((item) => item.id === templateId);

  const schedule = schedules.find(
    (item) => item.templateId === template?.id,
  );

  const templateActivities = useMemo(
    () =>
      activities
        .filter((activity) => activity.scheduleId === schedule?.id)
        .sort((a, b) => {
          if (a.sortOrder !== b.sortOrder) {
            return a.sortOrder - b.sortOrder;
          }

          return a.code.localeCompare(b.code);
        }),
    [activities, schedule?.id],
  );

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [form, setForm] = useState<ActivityForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    new Set(),
  );

  if (!template) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <Link
          to="/project-templates"
          className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline"
        >
          <ArrowLeft size={16} />
          Back to Templates
        </Link>

        <div className="mt-8 rounded-xl border border-line bg-surface p-8 text-center">
          <FileStack
            className="mx-auto text-ink-muted"
            size={32}
          />

          <h1 className="mt-3 text-lg font-semibold text-ink">
            Template not found
          </h1>

          <p className="mt-1 text-sm text-ink-secondary">
            This project template could not be found.
          </p>
        </div>
      </div>
    );
  }

  function openCreate(parent: string | null = null) {
    setEditingId(null);
    setParentId(parent);
    setForm(emptyForm);
    setError(null);
    setShowForm(true);

    if (parent) {
      setExpandedIds((previous) => {
        const next = new Set(previous);
        next.add(parent);
        return next;
      });
    }
  }

  function openEdit(activityId: string) {
    const activity = templateActivities.find(
      (item) => item.id === activityId,
    );

    if (!activity) return;

    setEditingId(activity.id);
    setParentId(activity.parentId);
    setForm({
      code: activity.code,
      name: activity.name,
      durationDays:
        activity.durationDays === null
          ? ""
          : String(activity.durationDays),
      isMilestone: activity.isMilestone,
      isCritical: activity.isCritical,
    });
    setError(null);
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setParentId(null);
    setForm(emptyForm);
    setError(null);
  }

  async function saveActivity() {
    if (!schedule) {
      setError("This template does not have a schedule.");
      return;
    }

    if (!form.code.trim() || !form.name.trim()) {
      setError("Activity code and name are required.");
      return;
    }

    const duration =
      form.durationDays.trim() === ""
        ? null
        : Number(form.durationDays);

    if (
      duration !== null &&
      (!Number.isFinite(duration) || duration < 0)
    ) {
      setError("Duration must be a valid non-negative number.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (editingId) {
        const result = await updateTemplateActivity(editingId, {
          code: form.code.trim(),
          name: form.name.trim(),
          parentId,
          durationDays: duration,
          isMilestone: form.isMilestone,
          isCritical: form.isCritical,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }
      } else {
        const result = await createTemplateActivity({
          scheduleId: schedule.id,
          code: form.code.trim(),
          name: form.name.trim(),
          parentId,
          durationDays: duration,
          isMilestone: form.isMilestone,
          isCritical: form.isCritical,
          sortOrder: templateActivities.length,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }
      }

      closeForm();
    } finally {
      setSaving(false);
    }
  }

  async function removeActivity(activityId: string) {
    const activity = templateActivities.find(
      (item) => item.id === activityId,
    );

    if (!activity) return;

    const hasChildren = templateActivities.some(
      (item) => item.parentId === activityId,
    );

    const message = hasChildren
      ? `Delete "${activity.name}"? This activity has child activities.`
      : `Delete "${activity.name}"?`;

    if (!window.confirm(message)) return;

    setError(null);

    const result = await deleteTemplateActivity(activityId);

    if (!result.ok) {
      setError(result.error);
    }
  }

  function toggleExpanded(activityId: string) {
    setExpandedIds((previous) => {
      const next = new Set(previous);

      if (next.has(activityId)) {
        next.delete(activityId);
      } else {
        next.add(activityId);
      }

      return next;
    });
  }

  const childrenOf = (parentId: string | null) =>
    templateActivities.filter(
      (activity) => activity.parentId === parentId,
    );

  function renderActivity(
    activityId: string,
    depth: number,
  ): React.ReactNode {
    const activity = templateActivities.find(
      (item) => item.id === activityId,
    );

    if (!activity) return null;

    const children = childrenOf(activity.id);
    const hasChildren = children.length > 0;
    const expanded = expandedIds.has(activity.id);

    return (
      <div key={activity.id}>
        <div
          className="flex items-center gap-3 border-b border-line-soft px-6 py-4"
          style={{ paddingLeft: `${24 + depth * 28}px` }}
        >
          <div className="w-5 shrink-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleExpanded(activity.id)}
                className="text-ink-muted hover:text-ink"
                aria-label={
                  expanded
                    ? "Collapse activity"
                    : "Expand activity"
                }
              >
                {expanded ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronRight size={16} />
                )}
              </button>
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-ink-muted">
                {activity.code}
              </span>

              <span className="text-sm font-medium text-ink">
                {activity.name}
              </span>

              {activity.isMilestone && (
                <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                  Milestone
                </span>
              )}

              {activity.isCritical && (
                <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                  Critical
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-3 text-xs text-ink-muted">
              <span>
                {activity.durationDays === null
                  ? "No duration"
                  : `${activity.durationDays} days`}
              </span>

              {hasChildren && (
                <span>
                  {children.length}{" "}
                  {children.length === 1
                    ? "child"
                    : "children"}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => openCreate(activity.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <Plus size={14} />
              Child
            </button>

            <button
              type="button"
              onClick={() => openEdit(activity.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <Pencil size={14} />
              Edit
            </button>

            <button
              type="button"
              onClick={() => void removeActivity(activity.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-red-400 hover:underline"
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </div>

        {expanded &&
          children.map((child) =>
            renderActivity(child.id, depth + 1),
          )}
      </div>
    );
  }

  const rootActivities = childrenOf(null);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <Link
        to="/project-templates"
        className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline"
      >
        <ArrowLeft size={16} />
        Back to Templates
      </Link>

      {/* Header */}
      <div className="mt-6 flex flex-col gap-5 rounded-xl border border-line bg-surface p-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-elevated text-ink-secondary">
              <FileStack size={20} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-ink">
                  {template.name}
                </h1>

                <span className="rounded-full border border-line px-2 py-1 text-[10px] font-medium text-ink-secondary">
                  {template.status}
                </span>
              </div>

              {template.category && (
                <p className="mt-1 text-sm text-ink-muted">
                  {template.category}
                </p>
              )}
            </div>
          </div>

          {template.description && (
            <p className="mt-5 max-w-2xl text-sm text-ink-secondary">
              {template.description}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => openCreate()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
        >
          <Plus size={16} />
          Add Activity
        </button>
      </div>

      {/* WBS */}
      <section className="mt-6 rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line-soft px-6 py-5">
          <div>
            <h2 className="font-semibold text-ink">
              WBS Activities
            </h2>

            <p className="mt-1 text-sm text-ink-secondary">
              Manage the reusable work breakdown structure.
            </p>
          </div>

          <span className="text-xs text-ink-muted">
            {templateActivities.length}{" "}
            {templateActivities.length === 1
              ? "activity"
              : "activities"}
          </span>
        </div>

        {error && (
          <div className="border-b border-line-soft px-6 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {templateActivities.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-ink-secondary">
              No activities have been added to this template yet.
            </p>

            <button
              type="button"
              onClick={() => openCreate()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
            >
              <Plus size={16} />
              Add Activity
            </button>
          </div>
        ) : (
          <div>
            {rootActivities.map((activity) =>
              renderActivity(activity.id, 0),
            )}
          </div>
        )}
      </section>

      {/* Activity form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5">
          <div className="w-full max-w-lg rounded-xl border border-line bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  {editingId
                    ? "Edit Activity"
                    : parentId
                      ? "Add Child Activity"
                      : "Add Activity"}
                </h2>

                {parentId && !editingId && (
                  <p className="mt-1 text-xs text-ink-muted">
                    This activity will be added under the selected
                    parent.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="text-sm text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-ink-secondary">
                  Activity Code
                </label>

                <input
                  value={form.code}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      code: event.target.value,
                    }))
                  }
                  placeholder="e.g. 1.1"
                  className="mt-1 w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-ink-secondary">
                  Activity Name
                </label>

                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Activity name"
                  className="mt-1 w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-ink-secondary">
                  Duration (days)
                </label>

                <input
                  type="number"
                  min="0"
                  value={form.durationDays}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      durationDays: event.target.value,
                    }))
                  }
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-ink-secondary">
                <input
                  type="checkbox"
                  checked={form.isMilestone}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      isMilestone: event.target.checked,
                    }))
                  }
                />
                Milestone
              </label>

              <label className="flex items-center gap-2 text-sm text-ink-secondary">
                <input
                  type="checkbox"
                  checked={form.isCritical}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      isCritical: event.target.checked,
                    }))
                  }
                />
                Critical
              </label>

              {error && (
                <p className="text-sm text-red-400">{error}</p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-secondary"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void saveActivity()}
                  disabled={saving}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Create Activity"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}