import { Link, useParams } from "react-router-dom";
import { ArrowLeft, FileStack, Plus } from "lucide-react";
import { usePlatform } from "../app/PlatformProvider";

export function ProjectTemplateDetailPage() {
  const { templateId } = useParams<{ templateId: string }>();

  const {
    templates: getTemplates,
    templateSchedules: getTemplateSchedules,
    templateActivities: getTemplateActivities,
  } = usePlatform();

  const templates = getTemplates();
  const schedules = getTemplateSchedules();
  const activities = getTemplateActivities();

  const template = templates.find((item) => item.id === templateId);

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

  const schedule = schedules.find(
    (item) => item.templateId === template.id,
  );

  const templateActivities = activities
    .filter((activity) => activity.scheduleId === schedule?.id)
    .sort((a, b) => a.code.localeCompare(b.code));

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
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
        >
          Use Template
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

          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
          >
            <Plus size={16} />
            Add Activity
          </button>
        </div>

        {templateActivities.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-ink-secondary">
              No activities have been added to this template yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line-soft">
            {templateActivities.map((activity) => (
              <div
                key={activity.id}
                className="flex items-center justify-between gap-4 px-6 py-4"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">
                    <span className="text-ink-muted">
                      {activity.code}
                    </span>
                    {" — "}
                    {activity.name}
                  </p>

                  <div className="mt-1 flex items-center gap-3 text-xs text-ink-muted">
                    <span>
                      {activity.durationDays} days
                    </span>


                    {activity.isCritical && (
                      <span>Critical</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className="text-sm font-medium text-accent hover:underline"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}