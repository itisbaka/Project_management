import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { usePlatform } from "../app/PlatformProvider";
import { userName } from "../data/seed";
import { fmtDateTime, fmtShort } from "../features/schedule/utils/dates";
import { PlanStatus, type Plan, type Schedule } from "../types/domain";
import { scheduleWorkspacePath } from "../navigation/navConfig";

type Tab = "all" | "schedules" | "plans";

export function ScheduleHubPage() {
  const { projectId } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as Tab) || "all";
  const [search, setSearch] = useState("");
  const [planForm, setPlanForm] = useState(false);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [viewing, setViewing] = useState<Plan | null>(null);
  const platform = usePlatform();

  const project = projectId ? platform.projectById(projectId) : undefined;
  const schedules = projectId ? platform.schedulesForProject(projectId) : [];
  const plans = projectId ? platform.plansForProject(projectId) : [];

  const term = search.trim().toLowerCase();
  const shownSchedules = schedules.filter((s) => !term || s.name.toLowerCase().includes(term) || s.version.toLowerCase().includes(term));
  const shownPlans = plans.filter((p) => !term || p.name.toLowerCase().includes(term) || p.status.toLowerCase().includes(term));

  if (!project || !projectId) {
    return <div className="p-8 text-sm text-ink-secondary">You do not have access to this project.</div>;
  }

  function setTab(next: Tab) {
    setParams(next === "all" ? {} : { tab: next });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">Project / Schedule</p>
          <h1 className="mt-0.5 text-xl font-semibold text-ink">Schedule</h1>
          <p className="text-sm text-ink-secondary">{project.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="w-52 rounded-md border border-line bg-surface px-3 py-1.5 text-sm"
          />
          <button type="button" title="Coming soon" className="rounded-md border border-line px-3 py-1.5 text-sm text-ink-muted">
            Import
            <span className="ml-1.5 text-[10px] uppercase tracking-wide">Soon</span>
          </button>
          {platform.can("plan.create", project.id) && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setPlanForm(true);
              }}
              className="rounded-md bg-ink px-3 py-1.5 text-sm font-medium text-white hover:bg-ink-hover"
            >
              Create Plan
            </button>
          )}
        </div>
      </div>

      <div className="mb-6 flex gap-1 border-b border-line">
        {(["all", "schedules", "plans"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize " +
              (tab === t ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink-secondary")
            }
          >
            {t === "all" ? "All" : t === "schedules" ? "Schedules" : "Plans"}
          </button>
        ))}
      </div>

      {(tab === "all" || tab === "schedules") && (
        <section className="mb-8">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Schedules</h2>
              <p className="text-[11px] text-ink-muted">Construction timelines</p>
            </div>
            <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">{shownSchedules.length}</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {shownSchedules.map((s) => (
              <ScheduleCard key={s.id} schedule={s} projectId={project.id} />
            ))}
            {shownSchedules.length === 0 && (
              <div className="rounded-lg border border-dashed border-line bg-surface px-5 py-8 text-sm text-ink-muted">
                No schedules match.
              </div>
            )}
          </div>
        </section>
      )}

      {(tab === "all" || tab === "plans") && (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Plans</h2>
              <p className="text-[11px] text-ink-muted">Documentation-level planning artifacts</p>
            </div>
            <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">{shownPlans.length}</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {shownPlans.map((p) => (
              <PlanCard
                key={p.id}
                plan={p}
                scheduleName={schedules.find((s) => s.id === p.schedule_id)?.name ?? "Project-level"}
                createdBy={userName(platform.state, p.created_by)}
                canEdit={platform.can("plan.edit", project.id)}
                canArchive={platform.can("plan.archive", project.id)}
                onView={() => setViewing(p)}
                onEdit={() => {
                  setEditing(p);
                  setPlanForm(true);
                }}
                onArchive={() => void platform.updatePlan(p.id, { status: PlanStatus.ARCHIVED })}
              />
            ))}
            {shownPlans.length === 0 && (
              <div className="rounded-lg border border-dashed border-line bg-surface px-5 py-8 text-sm text-ink-muted">
                No plans match.
              </div>
            )}
          </div>
          <p className="mt-4 text-[11px] text-ink-muted">
            Plans are not activity schedules and have no progress calculations. Advanced plan workflows are deferred.
          </p>
        </section>
      )}

      {planForm && (
        <PlanForm
          projectId={project.id}
          schedules={schedules}
          initial={editing}
          onClose={() => {
            setPlanForm(false);
            setEditing(null);
          }}
        />
      )}
      {viewing && (
        <PlanDetail
          plan={viewing}
          scheduleName={schedules.find((s) => s.id === viewing.schedule_id)?.name ?? "Project-level"}
          createdBy={userName(platform.state, viewing.created_by)}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

function ScheduleCard({ schedule, projectId }: { schedule: Schedule; projectId: string }) {
  const { activitiesForSchedule, state } = usePlatform();
  const activities = activitiesForSchedule(schedule.id);
  const project = state.projects.find((p) => p.id === projectId);

  return (
    <Link
      to={scheduleWorkspacePath(projectId, schedule.id)}
      className="overflow-hidden rounded-lg border border-line bg-surface hover:border-ink-muted"
    >
      <div className="relative h-16 border-b border-line-soft bg-elevated px-4 py-3">
        <div className="flex h-full items-end gap-1">
          <span className="h-3 w-8 rounded-sm bg-ink-muted/40" />
          <span className="h-5 w-14 rounded-sm bg-ink-muted/60" />
          <span className="h-4 w-10 rounded-sm bg-ink-muted/40" />
          <span className="h-6 w-16 rounded-sm bg-ink/30" />
        </div>
        <span className="absolute right-3 top-2 rounded bg-ink px-1.5 py-0.5 font-mono text-[10px] text-white">{schedule.version}</span>
      </div>
      <div className="p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Schedule</span>
        </div>
        <h3 className="font-semibold text-ink">{schedule.name}</h3>
        <p className="mt-1 text-xs text-ink-secondary">
          Data date {fmtShort(schedule.data_date)} · {activities.length} activities
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-ink-muted">
          <div>Start {fmtShort(project?.start_date ?? schedule.data_date)}</div>
          <div>Finish {fmtShort(project?.finish_date ?? schedule.data_date)}</div>
          <div>Created by {userName(state, schedule.created_by)}</div>
          <div>Updated {fmtDateTime(schedule.updated_at)}</div>
        </dl>
      </div>
    </Link>
  );
}

function PlanCard({
  plan,
  scheduleName,
  createdBy,
  canEdit,
  canArchive,
  onView,
  onEdit,
  onArchive,
}: {
  plan: Plan;
  scheduleName: string;
  createdBy: string;
  canEdit: boolean;
  canArchive: boolean;
  onView: () => void;
  onEdit: () => void;
  onArchive: () => void;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <div className="mb-2 flex items-center justify-between">
        <span className="rounded border border-line px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-secondary">Plan</span>
        <span className="text-xs text-ink-secondary">{plan.status}</span>
      </div>
      <h3 className="font-semibold text-ink">{plan.name}</h3>
      <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">{plan.description || "No description"}</p>
      <p className="mt-3 text-xs text-ink-muted">
        {scheduleName} · {createdBy} · Created {fmtDateTime(plan.created_at)} · Updated {fmtDateTime(plan.updated_at)}
      </p>
      <div className="mt-3 flex gap-2 text-xs">
        <button type="button" onClick={onView} className="text-ink-secondary hover:underline">
          View
        </button>
        {canEdit && plan.status !== PlanStatus.ARCHIVED && (
          <button type="button" onClick={onEdit} className="text-ink-secondary hover:underline">
            Edit
          </button>
        )}
        {canArchive && plan.status !== PlanStatus.ARCHIVED && (
          <button type="button" onClick={onArchive} className="text-ink-secondary hover:underline">
            Archive
          </button>
        )}
      </div>
    </div>
  );
}

function PlanDetail({
  plan,
  scheduleName,
  createdBy,
  onClose,
}: {
  plan: Plan;
  scheduleName: string;
  createdBy: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-overlay p-4">
      <div className="w-full max-w-md rounded-lg border border-line bg-surface p-5">
        <h3 className="font-semibold text-ink">{plan.name}</h3>
        <p className="mt-1 text-xs uppercase tracking-wide text-ink-muted">Plan · {plan.status}</p>
        <p className="mt-3 text-sm text-ink-secondary">{plan.description || "No description"}</p>
        <p className="mt-3 text-xs text-ink-secondary">Associated schedule: {scheduleName}</p>
        <p className="text-xs text-ink-secondary">Created by {createdBy}</p>
        <p className="text-xs text-ink-secondary">Created {fmtDateTime(plan.created_at)}</p>
        <p className="text-xs text-ink-secondary">Updated {fmtDateTime(plan.updated_at)}</p>
        <p className="mt-4 text-[11px] text-ink-muted">Approvals, document links and planning calculations are deferred.</p>
        <button type="button" onClick={onClose} className="mt-4 text-sm text-ink hover:underline">
          Close
        </button>
      </div>
    </div>
  );
}

function PlanForm({
  projectId,
  schedules,
  initial,
  onClose,
}: {
  projectId: string;
  schedules: Schedule[];
  initial: Plan | null;
  onClose: () => void;
}) {
  const platform = usePlatform();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [status, setStatus] = useState<Plan["status"]>(initial?.status ?? PlanStatus.DRAFT);
  const [scheduleId, setScheduleId] = useState(initial?.schedule_id ?? "");
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-overlay p-4">
      <div className="w-full max-w-md rounded-lg border border-line bg-surface p-5">
        <h3 className="font-semibold text-ink">{initial ? "Edit Plan" : "Create Plan"}</h3>
        <div className="mt-4 space-y-3">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Plan name" className="w-full rounded-md border border-line px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ink" />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="h-24 w-full rounded-md border border-line px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ink" />
          <select value={scheduleId} onChange={(e) => setScheduleId(e.target.value)} className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm">
            <option value="">Project-level (no schedule)</option>
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as Plan["status"])} className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm">
            {Object.values(PlanStatus).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-sm text-ink-secondary hover:text-ink">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              void (initial
                ? platform.updatePlan(initial.id, { name, description, status, schedule_id: scheduleId || null })
                : platform.createPlan({
                    project_id: projectId,
                    schedule_id: scheduleId || null,
                    name,
                    description,
                    status,
                  })
              ).then((result) => {
                if (!result.ok) setError(result.error);
                else onClose();
              });
            }}
            className="rounded-md bg-ink px-3 py-1.5 text-sm text-white"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
