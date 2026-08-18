import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { usePlatform } from "../app/PlatformProvider";
import { userName } from "../data/seed";
import { fmtDateTime, fmtShort } from "../features/schedule/utils/dates";
import { projectPath } from "../navigation/navConfig";

export function ProjectsPage() {
  const navigate = useNavigate();

  const {
    scheduleForProject,
    markProjectOpened,
    accessibleProjects,
    state,
    createProject,
  } = usePlatform();

  const projects = accessibleProjects();

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [finishDate, setFinishDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Projects
          </h1>

          <p className="mt-1 text-sm text-ink-secondary">
            Only projects you are an active member of are listed.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreate(true);
            setError(null);
          }}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
        >
          Create Project
        </button>
      </div>

      {/* Create Project Form */}
      {showCreate && (
        <form
          className="mb-6 rounded-xl border border-line bg-surface p-5"
          onSubmit={async (event) => {
            event.preventDefault();

            if (!name.trim()) {
              setError("Project name is required.");
              return;
            }

            if (!startDate || !finishDate) {
              setError("Start date and finish date are required.");
              return;
            }

            if (finishDate < startDate) {
              setError("Finish date cannot be before start date.");
              return;
            }

            setSaving(true);
            setError(null);

            const result = await createProject({
              name: name.trim(),
              start_date: startDate,
              finish_date: finishDate,
            });

            setSaving(false);

            if (!result.ok) {
              setError(result.error);
              return;
            }

            setName("");
            setStartDate("");
            setFinishDate("");
            setShowCreate(false);

            navigate(`/projects/${result.data.id}/overview`);
          }}
        >
          <h2 className="text-lg font-semibold text-ink">
            Create Project
          </h2>

          <p className="mt-1 text-sm text-ink-secondary">
            Create a new construction project and start managing its schedule.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {/* Project Name */}
            <div>
              <label className="text-sm font-medium text-ink">
                Project Name
              </label>

              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Commercial Building"
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            {/* Start Date */}
            <div>
              <label className="text-sm font-medium text-ink">
                Start Date
              </label>

              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            {/* Finish Date */}
            <div>
              <label className="text-sm font-medium text-ink">
                Finish Date
              </label>

              <input
                type="date"
                value={finishDate}
                onChange={(event) => setFinishDate(event.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="mt-4 text-sm text-red-600">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setError(null);
                setName("");
                setStartDate("");
                setFinishDate("");
              }}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-elevated"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create Project"}
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {projects.length === 0 && !showCreate && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-10 text-center">
          <h2 className="text-base font-semibold text-ink">
            No projects yet
          </h2>

          <p className="mt-1 text-sm text-ink-secondary">
            Create your first project to start managing schedules, activities,
            and project information.
          </p>

          <button
            type="button"
            onClick={() => {
              setShowCreate(true);
              setError(null);
            }}
            className="mt-5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
          >
            Create Project
          </button>
        </div>
      )}

      {/* Project List */}
      {projects.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const schedule = scheduleForProject(project.id);

            return (
              <Link
                key={project.id}
                to={projectPath(project.id, "overview")}
                onClick={() => markProjectOpened(project.id)}
                className="group rounded-lg border border-line bg-surface p-5 text-left hover:border-ink-muted"
              >
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-ink text-xs font-semibold text-white">
                    {project.name.slice(0, 2).toUpperCase()}
                  </div>

                  <span className="rounded border border-line px-1.5 py-0.5 font-mono text-xs text-ink-muted">
                    {schedule?.version}
                  </span>
                </div>

                <h3 className="mb-0.5 font-semibold text-ink">
                  {project.name}
                </h3>

                <p className="mb-4 text-xs text-ink-secondary">
                  {schedule?.name} —{" "}
                  {schedule ? fmtShort(schedule.data_date) : ""}
                </p>

                <div className="flex items-center justify-between border-t border-line-soft pt-3 text-xs text-ink-muted">
                  <span>
                    Created by{" "}
                    <span className="text-ink-secondary">
                      {userName(state, project.created_by)}
                    </span>
                  </span>

                  <span>
                    Updated{" "}
                    {fmtDateTime(project.updated_at).split(",")[0]}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}