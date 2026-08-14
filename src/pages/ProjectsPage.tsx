import { Link } from "react-router-dom";
import { usePlatform } from "../app/PlatformProvider";
import { userName } from "../data/seed";
import { fmtDateTime, fmtShort } from "../features/schedule/utils/dates";
import { projectPath } from "../navigation/navConfig";

export function ProjectsPage() {
  const { scheduleForProject, markProjectOpened, accessibleProjects, state } = usePlatform();
  const projects = accessibleProjects();

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <h1 className="text-xl font-semibold tracking-tight text-ink">Projects</h1>
      <p className="mb-6 text-sm text-ink-secondary">
        Only projects you are an active member of are listed. Creation is not in this pass.
      </p>

      {projects.length === 0 && <p className="text-sm text-ink-muted">You are not assigned to any projects.</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => {
          const schedule = scheduleForProject(p.id);
          return (
            <Link
              key={p.id}
              to={projectPath(p.id, "overview")}
              onClick={() => markProjectOpened(p.id)}
              className="group rounded-lg border border-line bg-surface p-5 text-left hover:border-ink-muted"
            >
              <div className="mb-3 flex items-start justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-ink text-xs font-semibold text-white">
                  {p.name.slice(0, 2).toUpperCase()}
                </div>
                <span className="rounded border border-line px-1.5 py-0.5 font-mono text-xs text-ink-muted">
                  {schedule?.version}
                </span>
              </div>
              <h3 className="mb-0.5 font-semibold text-ink">{p.name}</h3>
              <p className="mb-4 text-xs text-ink-secondary">
                {schedule?.name} — {schedule ? fmtShort(schedule.data_date) : ""}
              </p>
              <div className="flex items-center justify-between border-t border-line-soft pt-3 text-xs text-ink-muted">
                <span>
                  Created by <span className="text-ink-secondary">{userName(state, p.created_by)}</span>
                </span>
                <span>Updated {fmtDateTime(p.updated_at).split(",")[0]}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
