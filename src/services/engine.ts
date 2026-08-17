import {
  DependencyType,
  ProjectRole,
  MemberStatus,
  type Activity,
  type ActivityComment,
  type ActivityDependency,
  type ActivityHistory,
  type ActivityVersion,
  type DependencyVersion,
  type EngineResult,
  type HistoryAction,
  type MembershipHistory,
  type Plan,
  type PlatformState,
  type ProjectMember,
  type ScheduleVersion,
  type User,
} from "../types/domain";
import { ACCESS_DENIED, accessibleProjects, can, canAccessProject, canPatchActivity } from "../permissions/permissions";
import { nowIso } from "../features/schedule/utils/dates";
import { getChildren, nextCode } from "../features/schedule/utils/hierarchy";
import {
  validateActivityFields,
  validateParent,
  validateMilestoneRole,
  deletionBlockReason,
  validateDependencyType,
  validateLagDays,
} from "../features/schedule/utils/validation";
import { wouldCreateDependencyCycle, activitiesInSameSchedule } from "../features/schedule/utils/dependencies";
import { computeRollups } from "../features/schedule/utils/rollups";
import { captureScheduleVersion, isScheduleDirty, nextVersionLabel, nextVersionNumber, scheduleCommittedAuditValue } from "./scheduleSnapshot";

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function currentUser(state: PlatformState): User {
  const user = state.users.find((u) => u.id === state.currentUserId);
  if (!user) throw new Error("Current demo user not found.");
  return user;
}

function fail<T>(error: string): EngineResult<T> {
  return { ok: false, error };
}

function ok<T>(data: T, state: PlatformState): EngineResult<T> {
  return { ok: true, data, state };
}

function projectIdForSchedule(state: PlatformState, scheduleId: string): string | null {
  return state.schedules.find((s) => s.id === scheduleId)?.project_id ?? null;
}

function projectIdForActivity(state: PlatformState, activityId: string): string | null {
  const activity = state.activities.find((a) => a.id === activityId);
  if (!activity) return null;
  return projectIdForSchedule(state, activity.schedule_id);
}

function requireProject(state: PlatformState, projectId: string | null): string | null {
  const user = currentUser(state);
  if (!projectId || !canAccessProject(state, user.id, projectId)) return ACCESS_DENIED;
  return null;
}

function requirePerm(state: PlatformState, permission: Parameters<typeof can>[2], projectId: string): string | null {
  const denied = requireProject(state, projectId);
  if (denied) return denied;
  if (!can(state, currentUser(state).id, permission, projectId)) {
    return "You do not have permission to perform this action.";
  }
  return null;
}

function appendHistory(
  state: PlatformState,
  entry: Omit<ActivityHistory, "id" | "created_at" | "user_id" | "user_name">,
): ActivityHistory {
  const user = currentUser(state);
  return {
    ...entry,
    id: uid("hist"),
    user_id: user.id,
    user_name: user.name,
    created_at: nowIso(),
  };
}

function scheduleOfActivity(state: PlatformState, activity: Activity) {
  const schedule = state.schedules.find((s) => s.id === activity.schedule_id);
  if (!schedule) return null;
  return schedule;
}

export function setCurrentUser(state: PlatformState, userId: string): EngineResult<User> {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return fail("Unknown demo user.");
  return ok(user, { ...state, currentUserId: userId });
}

export function rememberOpenedProject(state: PlatformState, projectId: string): PlatformState {
  if (!canAccessProject(state, currentUser(state).id, projectId)) return state;
  if (state.recentlyOpenedProjectIds[0] === projectId) return state;
  const rest = state.recentlyOpenedProjectIds.filter((id) => id !== projectId);
  return { ...state, recentlyOpenedProjectIds: [projectId, ...rest].slice(0, 8) };
}

export function createActivity(
  state: PlatformState,
  input: {
    schedule_id: string;
    parent_id: string | null;
    name: string;
    start_date: string;
    finish_date: string;
    percent_complete: number;
    status: Activity["status"];
    is_milestone: boolean;
  },
): EngineResult<Activity> {
  const user = currentUser(state);
  const projectId = projectIdForSchedule(state, input.schedule_id);
  const denied = requirePerm(state, "activity.create", projectId ?? "");
  if (denied) return fail(denied);
  if (!projectId) return fail("Schedule not found.");

  const schedule = state.schedules.find((s) => s.id === input.schedule_id);
  if (!schedule) return fail("Schedule not found.");

  const scheduleActivities = state.activities.filter((a) => a.schedule_id === input.schedule_id);
  const parentErr = validateParent(scheduleActivities, null, input.parent_id, input.schedule_id);
  if (parentErr) return fail(parentErr);
  const milestoneErr = validateMilestoneRole(scheduleActivities, null, input.is_milestone);
  if (milestoneErr) return fail(milestoneErr);

  const start = input.is_milestone ? input.start_date : input.start_date;
  const finish = input.is_milestone ? input.start_date : input.finish_date;
  const fieldErr = validateActivityFields({ ...input, start_date: start, finish_date: finish });
  if (fieldErr) return fail(fieldErr);

  const activity: Activity = {
    id: uid("act"),
    schedule_id: input.schedule_id,
    parent_id: input.parent_id,
    code: nextCode(scheduleActivities, input.parent_id),
    name: input.name.trim(),
    start_date: start,
    finish_date: finish,
    planned_start: start,
    planned_finish: finish,
    actual_start: null,
    actual_finish: null,
    percent_complete: input.percent_complete,
    status: input.status,
    is_milestone: input.is_milestone,
    is_critical: false,
    created_at: nowIso(),
    updated_at: nowIso(),
    created_by: user.id,
    updated_by: user.id,
    deleted_at: null,
    deleted_by: null,
    deletion_reason: null,
  };

  const history = appendHistory(state, {
    activity_id: activity.id,
    project_id: schedule.project_id,
    schedule_id: schedule.id,
    action: "activity.created",
    field_name: null,
    old_value: null,
    new_value: activity.name,
    reason: null,
  });

  return ok(activity, {
    ...state,
    activities: [...state.activities, activity],
    history: [...state.history, history],
  });
}

export function updateActivity(
  state: PlatformState,
  activityId: string,
  patch: Partial<
    Pick<
      Activity,
      | "name"
      | "code"
      | "parent_id"
      | "start_date"
      | "finish_date"
      | "planned_start"
      | "planned_finish"
      | "actual_start"
      | "actual_finish"
      | "percent_complete"
      | "status"
      | "is_milestone"
      | "is_critical"
    >
  >,
): EngineResult<Activity> {
  const user = currentUser(state);
  const activity = state.activities.find((a) => a.id === activityId && !a.deleted_at);
  if (!activity) return fail("Activity not found.");
  const projectId = projectIdForSchedule(state, activity.schedule_id);
  const accessErr = requireProject(state, projectId);
  if (accessErr) return fail(accessErr);
  if (!projectId || !canPatchActivity(state, user.id, projectId, patch as Record<string, unknown>)) {
    return fail("You do not have permission to edit this activity.");
  }

  const schedule = scheduleOfActivity(state, activity);
  if (!schedule) return fail("Schedule not found.");

  const scheduleActivities = state.activities.filter((a) => a.schedule_id === activity.schedule_id);
  const isLeaf = getChildren(scheduleActivities, activity.id).length === 0;

  if (!isLeaf) {
    const derivedKeys = ["start_date", "finish_date", "percent_complete", "status"] as const;
    if (derivedKeys.some((k) => k in patch)) {
      return fail("Parent/group dates, progress, and status are calculated from sub-activities and cannot be edited.");
    }
    if (patch.is_milestone) {
      return fail("A group activity cannot be a milestone. Remove or re-parent sub-activities first.");
    }
  }

  const milestoneErr = validateMilestoneRole(scheduleActivities, activity.id, patch.is_milestone ?? activity.is_milestone);
  if (milestoneErr) return fail(milestoneErr);

  let next: Activity = { ...activity, ...patch, updated_at: nowIso(), updated_by: user.id };

  if (next.is_milestone) {
    next = { ...next, finish_date: next.start_date };
  }

  if ("parent_id" in patch) {
    const parentErr = validateParent(scheduleActivities, activity.id, next.parent_id, activity.schedule_id);
    if (parentErr) return fail(parentErr);
  }

  const fieldErr = validateActivityFields({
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
  if (fieldErr) return fail(fieldErr);

  const historyEntries: ActivityHistory[] = [];
  const track: { key: keyof typeof patch; action: HistoryAction; field: string }[] = [
    { key: "name", action: "activity.edited", field: "name" },
    { key: "code", action: "activity.edited", field: "code" },
    { key: "percent_complete", action: "progress.changed", field: "percent_complete" },
    { key: "status", action: "status.changed", field: "status" },
    { key: "start_date", action: "dates.changed", field: "start_date" },
    { key: "finish_date", action: "dates.changed", field: "finish_date" },
    { key: "planned_start", action: "dates.changed", field: "planned_start" },
    { key: "planned_finish", action: "dates.changed", field: "planned_finish" },
    { key: "actual_start", action: "dates.changed", field: "actual_start" },
    { key: "actual_finish", action: "dates.changed", field: "actual_finish" },
    { key: "parent_id", action: "parent.changed", field: "parent_id" },
    { key: "is_milestone", action: "activity.edited", field: "is_milestone" },
    { key: "is_critical", action: "activity.edited", field: "is_critical" },
  ];

  for (const t of track) {
    if (!(t.key in patch)) continue;
    const oldVal = String(activity[t.key] ?? "");
    const newVal = String(next[t.key] ?? "");
    if (oldVal === newVal) continue;
    historyEntries.push(
      appendHistory(state, {
        activity_id: activity.id,
        project_id: schedule.project_id,
        schedule_id: schedule.id,
        action: t.action,
        field_name: t.field,
        old_value: oldVal,
        new_value: newVal,
        reason: null,
      }),
    );
  }

  return ok(next, {
    ...state,
    activities: state.activities.map((a) => (a.id === activity.id ? next : a)),
    history: [...state.history, ...historyEntries],
  });
}

export function deleteActivity(
  state: PlatformState,
  activityId: string,
  reason: string,
): EngineResult<Activity> {
  const user = currentUser(state);
  const activity = state.activities.find((a) => a.id === activityId && !a.deleted_at);
  if (!activity) return fail("Activity not found.");
  const projectId = projectIdForSchedule(state, activity.schedule_id);
  const denied = requirePerm(state, "activity.delete", projectId ?? "");
  if (denied) return fail(denied);

  const schedule = scheduleOfActivity(state, activity);
  if (!schedule) return fail("Schedule not found.");

  const block = deletionBlockReason(state.activities, activityId);
  if (block) return fail(block);

  const trimmedReason = reason.trim();
  if (!trimmedReason) return fail("A deletion reason is required.");

  const ts = nowIso();
  const deleted: Activity = {
    ...activity,
    deleted_at: ts,
    deleted_by: user.id,
    deletion_reason: trimmedReason,
    updated_at: ts,
    updated_by: user.id,
  };

  const historyEntries: ActivityHistory[] = [];

  const deactivated = state.dependencies.map((d) => {
    if (d.deleted_at) return d;
    if (d.predecessor_activity_id !== activityId && d.successor_activity_id !== activityId) return d;
    historyEntries.push(
      appendHistory(state, {
        activity_id: activityId,
        project_id: schedule.project_id,
        schedule_id: schedule.id,
        action: "dependency.removed",
        field_name: "dependency",
        old_value: `${d.predecessor_activity_id} → ${d.successor_activity_id} (${d.type})`,
        new_value: null,
        reason: "Deactivated because a related activity was deleted",
      }),
    );
    return { ...d, deleted_at: ts, deleted_by: user.id };
  });

  historyEntries.push(
    appendHistory(state, {
      activity_id: activity.id,
      project_id: schedule.project_id,
      schedule_id: schedule.id,
      action: "activity.deleted",
      field_name: null,
      old_value: activity.name,
      new_value: null,
      reason: trimmedReason,
    }),
  );

  return ok(deleted, {
    ...state,
    activities: state.activities.map((a) => (a.id === activityId ? deleted : a)),
    dependencies: deactivated,
    history: [...state.history, ...historyEntries],
  });
}

/**
 * Restore a soft-deleted activity.
 * Dependencies deactivated at delete time are NOT recreated (explicit MVP rule).
 * If the original parent is missing or still deleted, the activity is restored at root.
 */
export function restoreActivity(state: PlatformState, activityId: string): EngineResult<Activity> {
  const user = currentUser(state);
  const activity = state.activities.find((a) => a.id === activityId);
  if (!activity) return fail("Activity not found.");
  if (!activity.deleted_at) return fail("This activity is not deleted.");
  const projectId = projectIdForSchedule(state, activity.schedule_id);
  const denied = requirePerm(state, "activity.restore", projectId ?? "");
  if (denied) return fail(denied);

  const schedule = scheduleOfActivity(state, activity);
  if (!schedule) return fail("Schedule not found.");

  let parentId = activity.parent_id;
  let restoreNote = "Restored. Previously deactivated dependencies are not recreated.";
  if (parentId) {
    const parent = state.activities.find((a) => a.id === parentId && !a.deleted_at);
    if (!parent) {
      parentId = null;
      restoreNote += " Original parent is not active; restored as a root activity.";
    } else if (parent.is_milestone) {
      parentId = null;
      restoreNote += " Original parent is a milestone; restored as a root activity.";
    }
  }

  const ts = nowIso();
  const restored: Activity = {
    ...activity,
    parent_id: parentId,
    deleted_at: null,
    deleted_by: null,
    deletion_reason: null,
    updated_at: ts,
    updated_by: user.id,
  };

  const history = appendHistory(state, {
    activity_id: activity.id,
    project_id: schedule.project_id,
    schedule_id: schedule.id,
    action: "activity.restored",
    field_name: parentId === activity.parent_id ? null : "parent_id",
    old_value: activity.parent_id,
    new_value: parentId,
    reason: restoreNote,
  });

  return ok(restored, {
    ...state,
    activities: state.activities.map((a) => (a.id === activityId ? restored : a)),
    history: [...state.history, history],
  });
}

export function addDependency(
  state: PlatformState,
  successorId: string,
  predecessorId: string,
  options?: { type?: ActivityDependency["type"]; lag_days?: number },
): EngineResult<ActivityDependency> {
  const projectId = projectIdForActivity(state, successorId);
  const denied = requirePerm(state, "activity.manage_dependencies", projectId ?? "");
  if (denied) return fail(denied);

  if (!activitiesInSameSchedule(state.activities, successorId, predecessorId)) {
    return fail("Both activities must belong to the same active schedule.");
  }

  const successor = state.activities.find((a) => a.id === successorId)!;
  const schedule = scheduleOfActivity(state, successor);
  if (!schedule) return fail("Schedule not found.");

  const type = options?.type ?? DependencyType.FS;
  const lag_days = options?.lag_days ?? 0;
  const typeErr = validateDependencyType(type);
  if (typeErr) return fail(typeErr);
  const lagErr = validateLagDays(lag_days);
  if (lagErr) return fail(lagErr);

  if (wouldCreateDependencyCycle(state.dependencies, predecessorId, successorId)) {
    return fail("Can't add — this would create a circular dependency.");
  }

  const exists = state.dependencies.some(
    (d) =>
      !d.deleted_at &&
      d.predecessor_activity_id === predecessorId &&
      d.successor_activity_id === successorId,
  );
  if (exists) return fail("That predecessor is already linked.");

  const dep: ActivityDependency = {
    id: uid("dep"),
    predecessor_activity_id: predecessorId,
    successor_activity_id: successorId,
    type,
    lag_days,
    deleted_at: null,
    deleted_by: null,
  };

  const history = appendHistory(state, {
    activity_id: successorId,
    project_id: schedule.project_id,
    schedule_id: schedule.id,
    action: "dependency.added",
    field_name: "predecessor",
    old_value: null,
    new_value: `${predecessorId}|${type}|${lag_days}`,
    reason: null,
  });

  return ok(dep, {
    ...state,
    dependencies: [...state.dependencies, dep],
    history: [...state.history, history],
  });
}

export function removeDependency(
  state: PlatformState,
  successorId: string,
  predecessorId: string,
): EngineResult<ActivityDependency> {
  const user = currentUser(state);
  const projectId = projectIdForActivity(state, successorId);
  const denied = requirePerm(state, "activity.manage_dependencies", projectId ?? "");
  if (denied) return fail(denied);

  const dep = state.dependencies.find(
    (d) =>
      !d.deleted_at &&
      d.successor_activity_id === successorId &&
      d.predecessor_activity_id === predecessorId,
  );
  if (!dep) return fail("Dependency not found.");

  const successor = state.activities.find((a) => a.id === successorId);
  if (!successor) return fail("Activity not found.");
  const schedule = scheduleOfActivity(state, successor);
  if (!schedule) return fail("Schedule not found.");

  const ts = nowIso();
  const updated: ActivityDependency = { ...dep, deleted_at: ts, deleted_by: user.id };
  const history = appendHistory(state, {
    activity_id: successorId,
    project_id: schedule.project_id,
    schedule_id: schedule.id,
    action: "dependency.removed",
    field_name: "predecessor",
    old_value: predecessorId,
    new_value: null,
    reason: null,
  });

  return ok(updated, {
    ...state,
    dependencies: state.dependencies.map((d) => (d.id === dep.id ? updated : d)),
    history: [...state.history, history],
  });
}

export function addComment(
  state: PlatformState,
  activityId: string,
  body: string,
): EngineResult<ActivityComment> {
  const user = currentUser(state);
  const projectId = projectIdForActivity(state, activityId);
  const denied = requirePerm(state, "activity.comment", projectId ?? "");
  if (denied) return fail(denied);

  const activity = state.activities.find((a) => a.id === activityId && !a.deleted_at);
  if (!activity) return fail("Activity not found.");
  const schedule = scheduleOfActivity(state, activity);
  if (!schedule) return fail("Schedule not found.");

  const text = body.trim();
  if (!text) return fail("Comment cannot be empty.");

  const comment: ActivityComment = {
    id: uid("cmt"),
    activity_id: activityId,
    user_id: user.id,
    author_name: user.name,
    body: text,
    created_at: nowIso(),
  };

  const history = appendHistory(state, {
    activity_id: activityId,
    project_id: schedule.project_id,
    schedule_id: schedule.id,
    action: "comment.added",
    field_name: "comment",
    old_value: null,
    new_value: text,
    reason: null,
  });

  return ok(comment, {
    ...state,
    comments: [...state.comments, comment],
    history: [...state.history, history],
  });
}

/**
 * Update Schedule: validate working state, then atomically append one ScheduleVersion
 * (with ActivityVersion + DependencyVersion pictures) and one schedule.committed audit row.
 * No-op when the working picture already matches the current version (comments do not dirty).
 * Live Activity/Dependency rows are not replaced. Not a CPM engine or database persist.
 *
 * Permission (existing matrix, no new permission): activity.edit OR activity.update_progress.
 * That currently includes Site Engineer. Viewer cannot commit. Membership is still required.
 */
export function commitSchedule(state: PlatformState, scheduleId: string): EngineResult<PlatformState> {
  const user = currentUser(state);
  const schedule = state.schedules.find((s) => s.id === scheduleId);
  if (!schedule) return fail("Schedule not found.");
  const accessErr = requireProject(state, schedule.project_id);
  if (accessErr) return fail(accessErr);
  if (
    !can(state, user.id, "activity.edit", schedule.project_id) &&
    !can(state, user.id, "activity.update_progress", schedule.project_id)
  ) {
    return fail("You do not have permission to update the schedule.");
  }

  if (!isScheduleDirty(state, scheduleId)) {
    return ok(state, state);
  }

  const activities = state.activities.filter((a) => a.schedule_id === scheduleId && !a.deleted_at);
  for (const a of activities) {
    const fieldErr = validateActivityFields({
      name: a.name,
      start_date: a.start_date,
      finish_date: a.finish_date,
      percent_complete: a.percent_complete,
      status: a.status,
      is_milestone: a.is_milestone,
      planned_start: a.planned_start,
      planned_finish: a.planned_finish,
      actual_start: a.actual_start,
      actual_finish: a.actual_finish,
    });
    if (fieldErr) return fail(`${a.code} ${a.name}: ${fieldErr}`);
    const milestoneErr = validateMilestoneRole(activities, a.id, a.is_milestone);
    if (milestoneErr) return fail(`${a.code} ${a.name}: ${milestoneErr}`);
    const parentErr = validateParent(activities, a.id, a.parent_id, scheduleId);
    if (parentErr) return fail(`${a.code} ${a.name}: ${parentErr}`);
  }

  computeRollups(activities);

  const ts = nowIso();
  const versionNumber = nextVersionNumber(state, scheduleId);
  const versionLabel = nextVersionLabel(schedule.version, versionNumber);
  const previousVersionId = schedule.current_version_id;
  const capture = captureScheduleVersion(state, scheduleId, {
    id: uid("sver"),
    version_number: versionNumber,
    version_label: versionLabel,
    created_by: user.id,
    created_at: ts,
    notes: null,
    is_current: true,
  });

  const history = appendHistory(state, {
    activity_id: null,
    project_id: schedule.project_id,
    schedule_id: schedule.id,
    action: "schedule.committed",
    field_name: "schedule_version_id",
    old_value: previousVersionId,
    new_value: scheduleCommittedAuditValue(capture.version),
    reason: null,
  });

  const next: PlatformState = {
    ...state,
    schedules: state.schedules.map((s) =>
      s.id === scheduleId
        ? {
            ...s,
            version: versionLabel,
            updated_at: ts,
            last_committed_at: ts,
            current_version_id: capture.version.id,
          }
        : s,
    ),
    projects: state.projects.map((p) => (p.id === schedule.project_id ? { ...p, updated_at: ts } : p)),
    scheduleVersions: [
      ...state.scheduleVersions.map((v) =>
        v.schedule_id === scheduleId && v.is_current ? { ...v, is_current: false } : v,
      ),
      capture.version,
    ],
    activityVersions: [...state.activityVersions, ...capture.activityVersions],
    dependencyVersions: [...state.dependencyVersions, ...capture.dependencyVersions],
    history: [...state.history, history],
  };

  return ok(next, next);
}

export { isScheduleDirty };

export function versionsForSchedule(state: PlatformState, scheduleId: string): ScheduleVersion[] {
  const projectId = projectIdForSchedule(state, scheduleId);
  if (requireProject(state, projectId)) return [];
  return [...state.scheduleVersions.filter((v) => v.schedule_id === scheduleId)].sort(
    (a, b) => b.version_number - a.version_number,
  );
}

export function scheduleVersionPicture(
  state: PlatformState,
  versionId: string,
): {
  version: ScheduleVersion;
  activities: ActivityVersion[];
  dependencies: DependencyVersion[];
} | null {
  const version = state.scheduleVersions.find((v) => v.id === versionId);
  if (!version) return null;
  const projectId = projectIdForSchedule(state, version.schedule_id);
  if (requireProject(state, projectId)) return null;
  return {
    version,
    activities: state.activityVersions
      .filter((a) => a.schedule_version_id === versionId)
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
    dependencies: state.dependencyVersions.filter((d) => d.schedule_version_id === versionId),
  };
}

export function deletedActivitiesForSchedule(state: PlatformState, scheduleId: string): Activity[] {
  const projectId = projectIdForSchedule(state, scheduleId);
  if (requireProject(state, projectId)) return [];
  return state.activities.filter((a) => a.schedule_id === scheduleId && Boolean(a.deleted_at));
}

export function activitiesForSchedule(state: PlatformState, scheduleId: string): Activity[] {
  const projectId = projectIdForSchedule(state, scheduleId);
  if (requireProject(state, projectId)) return [];
  return state.activities.filter((a) => a.schedule_id === scheduleId && !a.deleted_at);
}

export function schedulesForProject(state: PlatformState, projectId: string) {
  if (requireProject(state, projectId)) return [];
  return state.schedules.filter((s) => s.project_id === projectId);
}

export function plansForProject(state: PlatformState, projectId: string) {
  if (requireProject(state, projectId)) return [];
  return state.plans.filter((p) => p.project_id === projectId && p.status !== "Archived");
}

export function allPlansForProject(state: PlatformState, projectId: string) {
  if (requireProject(state, projectId)) return [];
  return state.plans.filter((p) => p.project_id === projectId);
}

export function membersForProject(state: PlatformState, projectId: string) {
  if (requireProject(state, projectId)) return [];
  return state.members.filter((m) => m.project_id === projectId);
}

export function createPlan(
  state: PlatformState,
  input: { project_id: string; schedule_id: string | null; name: string; description: string; status: Plan["status"] },
): EngineResult<Plan> {
  const user = currentUser(state);
  const denied = requirePerm(state, "plan.create", input.project_id);
  if (denied) return fail(denied);
  if (!input.name.trim()) return fail("Plan name is required.");
  if (input.schedule_id) {
    const sch = state.schedules.find((s) => s.id === input.schedule_id && s.project_id === input.project_id);
    if (!sch) return fail("Associated schedule was not found in this project.");
  }
  const plan: Plan = {
    id: uid("plan"),
    project_id: input.project_id,
    schedule_id: input.schedule_id,
    name: input.name.trim(),
    description: input.description.trim(),
    status: input.status,
    created_by: user.id,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  return ok(plan, { ...state, plans: [...state.plans, plan] });
}

export function updatePlan(
  state: PlatformState,
  planId: string,
  patch: Partial<Pick<Plan, "name" | "description" | "status" | "schedule_id">>,
): EngineResult<Plan> {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan) return fail("Plan not found.");
  const perm = patch.status === "Archived" ? "plan.archive" : "plan.edit";
  const denied = requirePerm(state, perm, plan.project_id);
  if (denied) return fail(denied);
  const next = { ...plan, ...patch, updated_at: nowIso() };
  if (patch.schedule_id) {
    const sch = state.schedules.find((s) => s.id === patch.schedule_id && s.project_id === plan.project_id);
    if (!sch) return fail("Associated schedule was not found in this project.");
  }
  if (patch.name !== undefined && !patch.name.trim()) return fail("Plan name is required.");
  return ok(next, { ...state, plans: state.plans.map((p) => (p.id === planId ? next : p)) });
}

function appendMembershipHistory(
  state: PlatformState,
  entry: Omit<MembershipHistory, "id" | "created_at" | "performed_by_user_id" | "performed_by_name">,
): MembershipHistory {
  const user = currentUser(state);
  return {
    ...entry,
    id: uid("mhist"),
    performed_by_user_id: user.id,
    performed_by_name: user.name,
    created_at: nowIso(),
  };
}

export function addProjectMember(
  state: PlatformState,
  input: { project_id: string; user_id: string; role: ProjectRole },
): EngineResult<ProjectMember> {
  const user = currentUser(state);
  const denied = requirePerm(state, "member.manage", input.project_id);
  if (denied) return fail(denied);
  const target = state.users.find((u) => u.id === input.user_id);
  if (!target) return fail("User not found.");
  const existing = state.members.find((m) => m.project_id === input.project_id && m.user_id === input.user_id);
  if (existing && existing.status === MemberStatus.ACTIVE) return fail("That user is already an active member.");
  const ts = nowIso();
  const member: ProjectMember = existing
    ? { ...existing, role: input.role, status: MemberStatus.ACTIVE, invited_by: user.id, updated_at: ts, joined_at: ts }
    : {
        id: uid("mem"),
        project_id: input.project_id,
        user_id: input.user_id,
        role: input.role,
        status: MemberStatus.ACTIVE,
        joined_at: ts,
        invited_by: user.id,
        created_at: ts,
        updated_at: ts,
      };
  const history = appendMembershipHistory(state, {
    project_id: input.project_id,
    member_user_id: input.user_id,
    action: existing ? "member.added" : "member.added",
    old_role: existing?.role ?? null,
    new_role: input.role,
    reason: null,
  });
  const members = existing
    ? state.members.map((m) => (m.id === existing.id ? member : m))
    : [...state.members, member];
  return ok(member, { ...state, members, membershipHistory: [...state.membershipHistory, history] });
}

export function changeMemberRole(
  state: PlatformState,
  memberId: string,
  role: ProjectRole,
): EngineResult<ProjectMember> {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return fail("Member not found.");
  const denied = requirePerm(state, "member.manage", member.project_id);
  if (denied) return fail(denied);
  const next = { ...member, role, updated_at: nowIso() };
  const history = appendMembershipHistory(state, {
    project_id: member.project_id,
    member_user_id: member.user_id,
    action: "member.role_changed",
    old_role: member.role,
    new_role: role,
    reason: null,
  });
  return ok(next, {
    ...state,
    members: state.members.map((m) => (m.id === memberId ? next : m)),
    membershipHistory: [...state.membershipHistory, history],
  });
}

export function removeProjectMember(state: PlatformState, memberId: string): EngineResult<ProjectMember> {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return fail("Member not found.");
  const denied = requirePerm(state, "member.manage", member.project_id);
  if (denied) return fail(denied);
  if (member.user_id === currentUser(state).id) return fail("You cannot remove your own membership in this demo.");
  const next = { ...member, status: MemberStatus.REMOVED, updated_at: nowIso() };
  const history = appendMembershipHistory(state, {
    project_id: member.project_id,
    member_user_id: member.user_id,
    action: "member.removed",
    old_role: member.role,
    new_role: member.role,
    reason: null,
  });
  return ok(next, {
    ...state,
    members: state.members.map((m) => (m.id === memberId ? next : m)),
    membershipHistory: [...state.membershipHistory, history],
  });
}

export function projectIsolationOk(state: PlatformState, projectId: string, activityId: string): boolean {
  if (!canAccessProject(state, currentUser(state).id, projectId)) return false;
  const activity = state.activities.find((a) => a.id === activityId);
  if (!activity) return false;
  const schedule = state.schedules.find((s) => s.id === activity.schedule_id);
  return schedule?.project_id === projectId;
}

export { canAccessProject, accessibleProjects };
