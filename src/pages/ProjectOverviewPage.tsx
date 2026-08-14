import { Link, useParams } from "react-router-dom";
import { AlertTriangle, Clock, Flag } from "lucide-react";
import { usePlatform } from "../app/PlatformProvider";
import { fmtShort, todayStr } from "../features/schedule/utils/dates";
import { isLeaf } from "../features/schedule/utils/hierarchy";
import { computeRollups, overallProgress } from "../features/schedule/utils/rollups";
import { StatusPill } from "../features/schedule/components/StatusPill";
import { ActivityStatus } from "../types/domain";
import { projectPath, scheduleWorkspacePath } from "../navigation/navConfig";

export function ProjectOverviewPage() {
  const { projectId } = useParams();
  const { projectById, scheduleForProject, activitiesForSchedule } = usePlatform();
  const project = projectId ? projectById(projectId) : undefined;
  const schedule = project ? scheduleForProject(project.id) : undefined;
  const activities = schedule ? activitiesForSchedule(schedule.id) : [];
  const rollups = computeRollups(activities);

  if (!project || !schedule) {
    return <div className="p-8 text-sm text-ink-secondary">You do not have access to this project.</div>;
  }

  const leafs = activities.filter((a) => isLeaf(activities, a.id));
  const completed = leafs.filter((a) => rollups[a.id]?.status === ActivityStatus.COMPLETE);
  const delayed = leafs.filter((a) => rollups[a.id]?.status === ActivityStatus.DELAYED);
  const upcoming = leafs
    .filter((a) => a.percent_complete === 0 && a.start_date >= todayStr())
    .sort((a, b) => (a.start_date < b.start_date ? -1 : 1))
    .slice(0, 5);
  const milestones = activities.filter((a) => a.is_milestone);
  const overall = overallProgress(activities, rollups);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink">{project.name}</h1>
          <p className="text-sm text-ink-secondary">Overview · {schedule.name}</p>
        </div>
        <Link
          to={projectPath(project.id, "schedule")}
          className="rounded-md bg-ink px-3.5 py-2 text-sm font-medium text-white hover:bg-ink-hover"
        >
          Open Schedule →
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Overall Progress" value={overall + "%"} />
        <Stat
          label="Schedule Status"
          value={delayed.length ? "Delayed" : "On Track"}
          tone={delayed.length ? "text-red-600" : "text-emerald-600"}
        />
        <Stat label="Completed Activities" value={`${completed.length} / ${leafs.length}`} />
        <Stat
          label="Delayed Activities"
          value={String(delayed.length)}
          tone={delayed.length ? "text-red-600" : "text-ink"}
        />
      </div>
      <p className="mb-4 text-[11px] text-ink-muted">
        Overall progress uses the DEMO ASSUMPTION duration-weighted roll-up (OQ-003 / BUSINESS DECISION).
      </p>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
            <Clock size={15} className="text-ink-muted" /> Upcoming Activities
          </h3>
          <div className="space-y-2">
            {upcoming.length === 0 && <p className="text-sm text-ink-muted">Nothing scheduled to start soon.</p>}
            {upcoming.map((a) => (
              <Link
                key={a.id}
                to={`${scheduleWorkspacePath(project.id, schedule.id)}?activity=${a.id}`}
                className="flex items-center justify-between text-sm hover:text-ink"
              >
                <span className="text-ink-secondary">{a.name}</span>
                <span className="font-mono text-xs text-ink-muted">{fmtShort(a.start_date)}</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
            <Flag size={15} className="text-ink-muted" /> Key Milestones
          </h3>
          <div className="space-y-2">
            {milestones.map((a) => (
              <Link
                key={a.id}
                to={`${scheduleWorkspacePath(project.id, schedule.id)}?activity=${a.id}`}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-ink-secondary">{a.name}</span>
                <StatusPill status={rollups[a.id]?.status ?? a.status} />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {delayed.length > 0 && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-red-800">
            <AlertTriangle size={15} /> Delayed Activities
          </h3>
          <div className="space-y-1.5">
            {delayed.map((a) => (
              <Link
                key={a.id}
                to={`${scheduleWorkspacePath(project.id, schedule.id)}?activity=${a.id}`}
                className="flex justify-between text-sm text-red-700 hover:underline"
              >
                <span>{a.name}</span>
                <span className="font-mono text-xs">was due {fmtShort(a.finish_date)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="mb-1 text-xs text-ink-secondary">{label}</p>
      <p className={"text-2xl font-semibold " + (tone || "text-ink")}>{value}</p>
    </div>
  );
}
