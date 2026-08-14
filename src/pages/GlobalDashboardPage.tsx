import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarRange, CheckSquare } from "lucide-react";
import { usePlatform } from "../app/PlatformProvider";
import { computeRollups } from "../features/schedule/utils/rollups";
import { isLeaf } from "../features/schedule/utils/hierarchy";
import { ActivityStatus } from "../types/domain";
import { projectPath, scheduleWorkspacePath } from "../navigation/navConfig";
import { userName } from "../data/seed";
import { fmtDateTime, fmtShort } from "../features/schedule/utils/dates";
import type { Project } from "../types/domain";

function initialsFromName(name: string): string {
  const parts = name.replace(/\./g, " ").split(/\s+/).filter(Boolean);

  return parts
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

type DashboardTab = "home" | "projects";

export function GlobalDashboardPage() {
  const {
    currentUser,
    scheduleForProject,
    activitiesForSchedule,
    accessibleProjects,
    markProjectOpened,
    state,
  } = usePlatform();

  const [activeTab, setActiveTab] = useState<DashboardTab>("home");

  const projects = accessibleProjects();

  const featured =
    projects.find((p) => p.id === state.recentlyOpenedProjectIds[0]) ?? projects[0];

  const featuredSchedule = featured
    ? scheduleForProject(featured.id)
    : undefined;

  const recentOrdered: Project[] = [];

  for (const id of state.recentlyOpenedProjectIds) {
    const p = projects.find((x) => x.id === id);
    if (p) {
      recentOrdered.push(p);
    }
  }

  for (const p of projects) {
    if (!recentOrdered.some((x) => x.id === p.id)) {
      recentOrdered.push(p);
    }
  }

  const statusFor = (project: Project) => {
    const schedule = scheduleForProject(project.id);
    const activities = schedule
      ? activitiesForSchedule(schedule.id)
      : [];

    const rollups = computeRollups(activities);

    const delayed = activities.filter(
      (a) =>
        isLeaf(activities, a.id) &&
        rollups[a.id]?.status === ActivityStatus.DELAYED,
    ).length;

    return {
      schedule,
      delayed,
    };
  };

  const scheduleUpdatesTo = featuredSchedule
    ? scheduleWorkspacePath(featured.id, featuredSchedule.id)
    : featured
      ? projectPath(featured.id, "schedule")
      : "#";

  const assignedWorkTo = featured
    ? projectPath(featured.id, "schedule")
    : "#";

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted">
        YULA WORKSPACE
      </p>

      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Welcome, {currentUser.name}
      </h1>

      <p className="mt-2 text-sm text-ink-secondary">
        Your projects, schedules and construction activity in one place.
      </p>

      {/* Dashboard tabs */}
      <div className="mt-6 -mx-1 overflow-x-auto">
        <div className="inline-flex min-w-min rounded-lg border border-line bg-surface p-1">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className={
              activeTab === "home"
                ? "rounded-md bg-accent px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-ink"
                : "rounded-md px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-ink-secondary hover:text-ink"
            }
          >
            MY HOME
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("projects")}
            className={
              activeTab === "projects"
                ? "rounded-md bg-accent px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-ink"
                : "rounded-md px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-ink-secondary hover:text-ink"
            }
          >
            PROJECTS
          </button>

          <span
            title="Project templates are not available in this release"
            className="cursor-not-allowed rounded-md px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-ink-muted"
          >
            PROJECT TEMPLATES
          </span>
        </div>
      </div>

      {/* ========================================================= */}
      {/* HOME TAB                                                   */}
      {/* ========================================================= */}
      {activeTab === "home" && (
        <>
          <section className="mt-10">
            <h2 className="text-lg font-semibold text-ink">
              My Home
            </h2>

            <p className="mt-1 text-sm text-ink-secondary">
              Your construction workspace at a glance.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {featured ? (
                <Link
                  to={projectPath(featured.id, "overview")}
                  className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 hover:border-line"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-xs font-semibold text-ink-secondary">
                    {initialsFromName(featured.name)}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {featured.name}
                    </span>

                    <span className="block text-xs text-ink-secondary">
                      Open project workspace
                    </span>
                  </span>

                  <ArrowRight
                    size={16}
                    className="shrink-0 text-accent opacity-80 group-hover:opacity-100"
                  />
                </Link>
              ) : (
                <div className="rounded-xl border border-line bg-surface p-4 text-sm text-ink-secondary">
                  You are not assigned to any projects.
                </div>
              )}

              {featured ? (
                <Link
                  to={scheduleUpdatesTo}
                  className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 hover:border-line"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-ink-secondary">
                    <CalendarRange size={18} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">
                      Schedule Updates
                    </span>

                    <span className="block text-xs text-ink-secondary">
                      Review the latest schedule activity
                    </span>
                  </span>

                  <ArrowRight
                    size={16}
                    className="shrink-0 text-accent opacity-80 group-hover:opacity-100"
                  />
                </Link>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-ink-muted">
                    <CalendarRange size={18} />
                  </span>

                  <span>
                    <span className="block text-sm font-medium text-ink">
                      Schedule Updates
                    </span>

                    <span className="block text-xs text-ink-secondary">
                      No project assigned
                    </span>
                  </span>
                </div>
              )}

              {featured ? (
                <Link
                  to={assignedWorkTo}
                  className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 hover:border-line"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-ink-secondary">
                    <CheckSquare size={18} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">
                      Assigned Work
                    </span>

                    <span className="block text-xs text-ink-secondary">
                      Tasks requiring your attention
                    </span>
                  </span>

                  <ArrowRight
                    size={16}
                    className="shrink-0 text-accent opacity-80 group-hover:opacity-100"
                  />
                </Link>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-ink-muted">
                    <CheckSquare size={18} />
                  </span>

                  <span>
                    <span className="block text-sm font-medium text-ink">
                      Assigned Work
                    </span>

                    <span className="block text-xs text-ink-secondary">
                      No project assigned
                    </span>
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Recent Projects */}
          <section className="mt-10">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Recent Projects
                </h2>

                <p className="mt-1 text-sm text-ink-secondary">
                  Projects you have recently accessed.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("projects")}
                className="shrink-0 text-sm font-medium text-accent hover:underline"
              >
                View all →
              </button>
            </div>

            {recentOrdered.length === 0 ? (
              <p className="mt-4 text-sm text-ink-secondary">
                No accessible projects to show.
              </p>
            ) : (
              <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
                {recentOrdered.map((project, i) => {
                  const { schedule, delayed } = statusFor(project);

                  return (
                    <div
                      key={project.id}
                      className={`flex items-center gap-3 px-4 py-3 ${
                        i > 0 ? "border-t border-line" : ""
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-elevated text-[11px] font-semibold text-ink-secondary">
                        {initialsFromName(project.name)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {project.name}
                        </p>

                        <p className="truncate text-xs text-ink-secondary">
                          {schedule?.name ?? "No schedule"}
                        </p>
                      </div>

                      {delayed > 0 ? (
                        <span className="hidden rounded-full border border-red-900/60 bg-red-950/40 px-2 py-0.5 text-[10px] font-medium text-red-300 sm:inline">
                          Delayed
                        </span>
                      ) : (
                        <span className="hidden rounded-full border border-emerald-900/50 bg-emerald-950/30 px-2 py-0.5 text-[10px] font-medium text-emerald-300 sm:inline">
                          On track
                        </span>
                      )}

                      <Link
                        to={projectPath(project.id, "overview")}
                        onClick={() => markProjectOpened(project.id)}
                        className="shrink-0 text-sm font-medium text-accent hover:underline"
                      >
                        Open →
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* ========================================================= */}
      {/* PROJECTS TAB                                               */}
      {/* ========================================================= */}
      {activeTab === "projects" && (
        <section className="mt-10">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              Projects
            </h2>

            <p className="mt-1 text-sm text-ink-secondary">
              Only projects you are an active member of are listed.
            </p>
          </div>

          {projects.length === 0 ? (
            <div className="mt-6 rounded-xl border border-line bg-surface p-6">
              <p className="text-sm text-ink-secondary">
                You are not assigned to any projects.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => {
                const schedule = scheduleForProject(project.id);

                return (
                  <Link
                    key={project.id}
                    to={projectPath(project.id, "overview")}
                    onClick={() => markProjectOpened(project.id)}
                    className="group rounded-xl border border-line bg-surface p-5 text-left transition hover:border-ink-muted"
                  >
                    <div className="mb-4 flex items-start justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-xs font-semibold text-white">
                        {initialsFromName(project.name)}
                      </div>

                      {schedule && (
                        <span className="rounded border border-line px-1.5 py-0.5 font-mono text-xs text-ink-muted">
                          v{schedule.version}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-ink group-hover:text-accent">
                      {project.name}
                    </h3>

                    <p className="mt-1 text-xs text-ink-secondary">
                      {schedule?.name ?? "No schedule"}
                      {schedule
                        ? ` — ${fmtShort(schedule.data_date)}`
                        : ""}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-line-soft pt-3 text-xs text-ink-muted">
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
        </section>
      )}
    </div>
  );
}