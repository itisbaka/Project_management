"use client";

import { useEffect, useState } from "react";

import YulaTopBar from "@/components/layout/YulaTopBar";

type TemplateActivity = {
  id: string;
  scheduleId: string;
  parentId: string | null;
  code: string;
  name: string;
  durationDays: number | null;
  isMilestone: boolean;
  isCritical: boolean;
  sortOrder: number;
};

type TemplateSchedule = {
  id: string;
  templateId: string;
  name: string;
  activities: TemplateActivity[];
};

type Template = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  schedule: TemplateSchedule | null;
  creator: { id: string; name: string; email: string };
};

export default function ProjectTemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [activityCode, setActivityCode] = useState("");
  const [activityName, setActivityName] = useState("");
  const [activityDuration, setActivityDuration] = useState("");
  const [activitySaving, setActivitySaving] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);

  async function loadTemplates() {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/templates");
      const result = await response.json();
      if (result.ok) {
        setTemplates(result.data.templates);
      } else {
        setLoadError(result.error || "Unable to load templates.");
      }
    } catch (err) {
      console.error(err);
      setLoadError("Unable to load templates.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTemplates();
  }, []);

  async function handleCreateTemplate(event: React.FormEvent) {
    event.preventDefault();

    if (!name.trim()) {
      setError("Template name is required.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          category: category.trim() || undefined,
        }),
      });
      const result = await response.json();

      if (!result.ok) {
        setError(result.error || "Unable to create template.");
        return;
      }

      setName("");
      setDescription("");
      setCategory("");
      setShowCreate(false);
      await loadTemplates();
    } catch (err) {
      console.error(err);
      setError("Unable to create template.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddActivity(event: React.FormEvent) {
    event.preventDefault();

    const template = templates.find((item) => item.id === selectedTemplateId);
    const schedule = template?.schedule;

    if (!schedule) {
      setActivityError("Select a template first.");
      return;
    }
    if (!activityCode.trim() || !activityName.trim()) {
      setActivityError("Activity code and name are required.");
      return;
    }

    setActivitySaving(true);
    setActivityError(null);

    try {
      const response = await fetch("/api/template-activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduleId: schedule.id,
          code: activityCode.trim(),
          name: activityName.trim(),
          durationDays: activityDuration ? Number(activityDuration) : null,
        }),
      });
      const result = await response.json();

      if (!result.ok) {
        setActivityError(result.error || "Unable to add activity.");
        return;
      }

      setActivityCode("");
      setActivityName("");
      setActivityDuration("");
      setSelectedTemplateId("");
      setShowActivityForm(false);
      await loadTemplates();
    } catch (err) {
      console.error(err);
      setActivityError("Unable to add activity.");
    } finally {
      setActivitySaving(false);
    }
  }

  return (
    <div className="projects-application">
      <YulaTopBar />

      <main className="my-home-page">
        <div className="page-intro">
          <span className="eyebrow">WORKSPACE SETUP</span>
          <h1>Project Templates</h1>
          <p>Reusable project structures for faster construction planning.</p>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="text-sm text-ink-muted">
            {loading
              ? "Loading templates..."
              : `${templates.length} template${templates.length === 1 ? "" : "s"} in your library.`}
          </p>

          <button
            type="button"
            onClick={() => {
              setShowCreate((value) => !value);
              setError(null);
            }}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            {showCreate ? "Close" : "+ Create Template"}
          </button>
        </div>

        {loadError && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
            {loadError}
          </div>
        )}

        {showCreate && (
          <form
            onSubmit={handleCreateTemplate}
            className="mt-6 rounded-xl border border-line bg-surface p-6"
          >
            <h2 className="text-lg font-semibold text-ink">Create Project Template</h2>

            <div className="mt-5 grid gap-4">
              <div>
                <label className="text-sm font-medium text-ink">Template Name</label>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Commercial Building"
                  className="mt-1 w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-ink">Description</label>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Describe what this template is used for..."
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-ink">Category</label>
                <input
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  placeholder="e.g. Residential, Commercial, Infrastructure"
                  className="mt-1 w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            </div>

            {error && <p className="mt-4 text-sm text-danger">{error}</p>}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setError(null);
                }}
                className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Template"}
              </button>
            </div>
          </form>
        )}

        {templates.length > 0 && (
          <div className="mt-6 rounded-xl border border-line bg-surface p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-ink">WBS Activities</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Add and organize activities for your project templates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowActivityForm((value) => !value);
                  setActivityError(null);
                }}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                {showActivityForm ? "Close" : "+ Add Activity"}
              </button>
            </div>

            {showActivityForm && (
              <form onSubmit={handleAddActivity} className="mt-6 border-t border-line-soft pt-6">
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <label className="text-sm font-medium text-ink">Template</label>
                    <select
                      value={selectedTemplateId}
                      onChange={(event) => setSelectedTemplateId(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink"
                    >
                      <option value="">Select template</option>
                      {templates.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-ink">Activity Code</label>
                    <input
                      value={activityCode}
                      onChange={(event) => setActivityCode(event.target.value)}
                      placeholder="e.g. 1.1"
                      className="mt-1 w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-ink">Duration (days)</label>
                    <input
                      type="number"
                      min="0"
                      value={activityDuration}
                      onChange={(event) => setActivityDuration(event.target.value)}
                      placeholder="e.g. 10"
                      className="mt-1 w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label className="text-sm font-medium text-ink">Activity Name</label>
                  <input
                    value={activityName}
                    onChange={(event) => setActivityName(event.target.value)}
                    placeholder="e.g. Site Preparation"
                    className="mt-1 w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink"
                  />
                </div>

                {activityError && <p className="mt-4 text-sm text-danger">{activityError}</p>}

                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    disabled={activitySaving}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    {activitySaving ? "Adding..." : "Add Activity"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {!loading && templates.length === 0 && !loadError && (
          <div className="mt-6 rounded-xl border border-line bg-surface p-8 text-center">
            <h2 className="font-semibold text-ink">No project templates yet</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Create a reusable project template to get started.
            </p>
          </div>
        )}

        {templates.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => {
              const activities = template.schedule?.activities ?? [];
              return (
                <div key={template.id} className="rounded-xl border border-line bg-surface p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-elevated text-ink-secondary">
                      🏗
                    </div>
                    <span className="rounded-full border border-line px-2 py-1 text-[10px] font-medium text-ink-secondary">
                      {template.status}
                    </span>
                  </div>

                  <h2 className="mt-4 font-semibold text-ink">{template.name}</h2>

                  {template.description && (
                    <p className="mt-1 text-sm text-ink-secondary">{template.description}</p>
                  )}

                  {template.category && (
                    <p className="mt-3 text-xs text-ink-muted">Category: {template.category}</p>
                  )}

                  <div className="mt-5 border-t border-line-soft pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      WBS Activities
                    </p>

                    {activities.length === 0 ? (
                      <p className="mt-2 text-xs text-ink-muted">No activities yet.</p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {activities.map((activity) => (
                          <div
                            key={activity.id}
                            className={`rounded-lg bg-elevated px-3 py-2 ${
                              activity.parentId ? "ml-5 border-l-2 border-line" : ""
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium text-ink">
                                  {activity.code} — {activity.name}
                                </p>
                                {activity.durationDays !== null && (
                                  <p className="text-xs text-ink-muted">
                                    {activity.durationDays} days
                                  </p>
                                )}
                              </div>
                              {activity.isMilestone && (
                                <span className="text-[10px] font-medium text-ink-secondary">
                                  Milestone
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-line-soft pt-4">
                    <div>
                      <p className="text-xs font-medium text-ink">
                        {activities.length} {activities.length === 1 ? "activity" : "activities"}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">Reusable WBS</p>
                    </div>
                    <span className="text-xs text-ink-muted">
                      By {template.creator?.name ?? "Unknown"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
