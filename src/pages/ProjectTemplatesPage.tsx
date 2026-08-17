import { Link } from "react-router-dom";
import { FileStack, ArrowRight } from "lucide-react";
import { usePlatform } from "../app/PlatformProvider";
import { useState } from "react";

export function ProjectTemplatesPage() {
    const {
        templates: getTemplates,
        templateSchedules: getTemplateSchedules,
        templateActivities: getTemplateActivities,
        createTemplateActivity,
        createTemplate,
    } = usePlatform();

    const templates = getTemplates();
    const templateSchedules = getTemplateSchedules();
    const templateActivities = getTemplateActivities();

    const [showCreate, setShowCreate] = useState(false);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [category, setCategory] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [selectedTemplateId, setSelectedTemplateId] = useState("");
    const [activityCode, setActivityCode] = useState("");
    const [activityName, setActivityName] = useState("");
    const [activityDuration, setActivityDuration] = useState("");
    const [activitySaving, setActivitySaving] = useState(false);
    const [activityError, setActivityError] = useState<string | null>(null);
    const [showActivityForm, setShowActivityForm] = useState(false);

    return (
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted">
                        PROJECT MANAGEMENT
                    </p>

                    <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">
                        Project Templates
                    </h1>

                    <p className="mt-2 text-sm text-ink-secondary">
                        Reusable project schedules and WBS structures.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => {
                            setShowCreate(true);
                            setError(null);
                        }}
                        className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
                    >
                        Create Template
                    </button>

                    <Link
                        to="/"
                        className="text-sm font-medium text-accent hover:underline"
                    >
                        ← Back to Home
                    </Link>
                </div>
            </div>

            {/* Create Template */}
            {showCreate && (
                <form
                    className="mt-8 rounded-xl border border-line bg-surface p-6"
                    onSubmit={async (event) => {
                        event.preventDefault();

                        if (!name.trim()) {
                            setError("Template name is required.");
                            return;
                        }

                        setSaving(true);
                        setError(null);

                        const result = await createTemplate({
                            name: name.trim(),
                            description: description.trim() || undefined,
                            category: category.trim() || undefined,
                        });

                        setSaving(false);

                        if (!result.ok) {
                            setError(result.error);
                            return;
                        }

                        setName("");
                        setDescription("");
                        setCategory("");
                        setShowCreate(false);
                    }}
                >
                    <h2 className="text-lg font-semibold text-ink">
                        Create Project Template
                    </h2>

                    <div className="mt-5 grid gap-4">
                        <div>
                            <label className="text-sm font-medium text-ink">
                                Template Name
                            </label>

                            <input
                                value={name}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                                placeholder="e.g. Commercial Building"
                                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none"
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-ink">
                                Description
                            </label>

                            <textarea
                                value={description}
                                onChange={(event) =>
                                    setDescription(event.target.value)
                                }
                                placeholder="Describe what this template is used for..."
                                rows={3}
                                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none"
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-ink">
                                Category
                            </label>

                            <input
                                value={category}
                                onChange={(event) =>
                                    setCategory(event.target.value)
                                }
                                placeholder="e.g. Residential, Commercial, Infrastructure"
                                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none"
                            />
                        </div>
                    </div>

                    {error && (
                        <p className="mt-4 text-sm text-red-600">
                            {error}
                        </p>
                    )}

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
                            {saving
                                ? "Creating..."
                                : "Create Template"}
                        </button>
                    </div>
                </form>
            )}

            {/* WBS Activity Manager */}
            {templates.length > 0 && (
                <div className="mt-8 rounded-xl border border-line bg-surface p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-semibold text-ink">
                                WBS Activities
                            </h2>

                            <p className="mt-1 text-sm text-ink-secondary">
                                Add and organize activities for your project
                                templates.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setShowActivityForm(
                                    (value) => !value,
                                );
                                setActivityError(null);
                            }}
                            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
                        >
                            {showActivityForm
                                ? "Close"
                                : "+ Add Activity"}
                        </button>
                    </div>

                    {/* Activity Form */}
                    {showActivityForm && (
                        <form
                            className="mt-6 border-t border-line-soft pt-6"
                            onSubmit={async (event) => {
                                event.preventDefault();

                                const schedule =
                                    templateSchedules.find(
                                        (item) =>
                                            item.template_id ===
                                                selectedTemplateId ||
                                            item.templateId ===
                                                selectedTemplateId,
                                    );

                                if (!schedule) {
                                    setActivityError(
                                        "Select a template first.",
                                    );
                                    return;
                                }

                                if (
                                    !activityCode.trim() ||
                                    !activityName.trim()
                                ) {
                                    setActivityError(
                                        "Activity code and name are required.",
                                    );
                                    return;
                                }

                                setActivitySaving(true);
                                setActivityError(null);

                                const result =
                                    await createTemplateActivity({
                                        scheduleId: schedule.id,
                                        code: activityCode.trim(),
                                        name: activityName.trim(),
                                        durationDays: activityDuration
                                            ? Number(activityDuration)
                                            : null,
                                    });

                                setActivitySaving(false);

                                if (!result.ok) {
                                    setActivityError(result.error);
                                    return;
                                }

                                setActivityCode("");
                                setActivityName("");
                                setActivityDuration("");
                                setSelectedTemplateId("");
                                setShowActivityForm(false);
                            }}
                        >
                            <div className="grid gap-4 md:grid-cols-3">
                                {/* Template */}
                                <div>
                                    <label className="text-sm font-medium text-ink">
                                        Template
                                    </label>

                                    <select
                                        value={selectedTemplateId}
                                        onChange={(event) =>
                                            setSelectedTemplateId(
                                                event.target.value,
                                            )
                                        }
                                        className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                                    >
                                        <option value="">
                                            Select template
                                        </option>

                                        {templates.map((template) => (
                                            <option
                                                key={template.id}
                                                value={template.id}
                                            >
                                                {template.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Activity Code */}
                                <div>
                                    <label className="text-sm font-medium text-ink">
                                        Activity Code
                                    </label>

                                    <input
                                        value={activityCode}
                                        onChange={(event) =>
                                            setActivityCode(
                                                event.target.value,
                                            )
                                        }
                                        placeholder="e.g. 1.1"
                                        className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                                    />
                                </div>

                                {/* Duration */}
                                <div>
                                    <label className="text-sm font-medium text-ink">
                                        Duration (days)
                                    </label>

                                    <input
                                        type="number"
                                        min="0"
                                        value={activityDuration}
                                        onChange={(event) =>
                                            setActivityDuration(
                                                event.target.value,
                                            )
                                        }
                                        placeholder="e.g. 10"
                                        className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                                    />
                                </div>
                            </div>

                            {/* Activity Name */}
                            <div className="mt-4">
                                <label className="text-sm font-medium text-ink">
                                    Activity Name
                                </label>

                                <input
                                    value={activityName}
                                    onChange={(event) =>
                                        setActivityName(
                                            event.target.value,
                                        )
                                    }
                                    placeholder="e.g. Site Preparation"
                                    className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                                />
                            </div>

                            {activityError && (
                                <p className="mt-4 text-sm text-red-600">
                                    {activityError}
                                </p>
                            )}

                            <div className="mt-5 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={activitySaving}
                                    className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                                >
                                    {activitySaving
                                        ? "Adding..."
                                        : "Add Activity"}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            )}

            {/* Template Library */}
            {templates.length === 0 ? (
                <div className="mt-8 rounded-xl border border-line bg-surface p-8 text-center">
                    <FileStack
                        className="mx-auto text-ink-muted"
                        size={32}
                    />

                    <h2 className="mt-3 font-semibold text-ink">
                        No project templates yet
                    </h2>

                    <p className="mt-1 text-sm text-ink-secondary">
                        Create a reusable project template to get started.
                    </p>
                </div>
            ) : (
                <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {templates.map((template) => {
                        const schedule = templateSchedules.find(
                            (schedule) =>
                                schedule.template_id ===
                                    template.id ||
                                schedule.templateId === template.id,
                        );

                        const activitiesForTemplate = schedule
                            ? templateActivities.filter(
                                  (activity) =>
                                      activity.schedule_id ===
                                      schedule.id,
                              )
                            : [];

                        return (
                            <div
                                key={template.id}
                                className="rounded-xl border border-line bg-surface p-5"
                            >
                                {/* Card Header */}
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-elevated text-ink-secondary">
                                        <FileStack size={18} />
                                    </div>

                                    <span className="rounded-full border border-line px-2 py-1 text-[10px] font-medium text-ink-secondary">
                                        {template.status}
                                    </span>
                                </div>

                                {/* Template Info */}
                                <h2 className="mt-4 font-semibold text-ink">
                                    {template.name}
                                </h2>

                                {template.description && (
                                    <p className="mt-1 text-sm text-ink-secondary">
                                        {template.description}
                                    </p>
                                )}

                                {template.category && (
                                    <p className="mt-3 text-xs text-ink-muted">
                                        Category: {template.category}
                                    </p>
                                )}

                                {/* WBS */}
                                <div className="mt-5 border-t border-line-soft pt-4">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                                        WBS Activities
                                    </p>

                                    {activitiesForTemplate.length === 0 ? (
                                        <p className="mt-2 text-xs text-ink-muted">
                                            No activities yet.
                                        </p>
                                    ) : (
                                        <div className="mt-2 space-y-2">
                                            {activitiesForTemplate.map(
                                                (activity) => (
                                                    <div
                                                        key={activity.id}
                                                        className={`rounded-lg bg-elevated px-3 py-2 ${
                                                            activity.parent_id
                                                                ? "ml-5 border-l-2 border-line"
                                                                : ""
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-3">
                                                            <div>
                                                                <p className="text-sm font-medium text-ink">
                                                                    {
                                                                        activity.code
                                                                    }{" "}
                                                                    —{" "}
                                                                    {
                                                                        activity.name
                                                                    }
                                                                </p>

                                                                {activity.duration_days !==
                                                                    null && (
                                                                    <p className="text-xs text-ink-muted">
                                                                        {
                                                                            activity.duration_days
                                                                        }{" "}
                                                                        days
                                                                    </p>
                                                                )}
                                                            </div>

                                                            {activity.is_milestone && (
                                                                <span className="text-[10px] font-medium text-ink-secondary">
                                                                    Milestone
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Footer */}
                                <div className="mt-5 flex items-center justify-between border-t border-line-soft pt-4">
                                    <div>
                                        <p className="text-xs font-medium text-ink">
                                            {
                                                activitiesForTemplate.length
                                            }{" "}
                                            {activitiesForTemplate.length ===
                                            1
                                                ? "activity"
                                                : "activities"}
                                        </p>

                                        <p className="mt-0.5 text-xs text-ink-muted">
                                            Reusable WBS
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        className="flex items-center gap-1 text-sm font-medium text-accent hover:underline"
                                    >
                                        Open Template
                                        <ArrowRight size={14} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}