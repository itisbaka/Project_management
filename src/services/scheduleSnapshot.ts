import type {
  Activity,
  ActivityDependency,
  ActivityHistory,
  ActivityVersion,
  DependencyVersion,
  PlatformState,
  ScheduleVersion,
} from "../types/domain";

export function scheduleOwnedIds(state: PlatformState, scheduleId: string): Set<string> {
  return new Set(state.activities.filter((a) => a.schedule_id === scheduleId).map((a) => a.id));
}

export function workingSlice(state: PlatformState, scheduleId: string): {
  activities: Activity[];
  dependencies: ActivityDependency[];
} {
  const ids = scheduleOwnedIds(state, scheduleId);
  return {
    activities: state.activities.filter((a) => a.schedule_id === scheduleId),
    dependencies: state.dependencies.filter(
      (d) => ids.has(d.predecessor_activity_id) || ids.has(d.successor_activity_id),
    ),
  };
}

function activityPicture(row: Activity | ActivityVersion) {
  return {
    activity_id: "activity_id" in row && !("schedule_id" in row) ? row.activity_id : (row as Activity).id,
    code: row.code,
    name: row.name,
    parent_id: row.parent_id,
    start_date: row.start_date,
    finish_date: row.finish_date,
    planned_start: row.planned_start,
    planned_finish: row.planned_finish,
    actual_start: row.actual_start,
    actual_finish: row.actual_finish,
    percent_complete: row.percent_complete,
    status: row.status,
    is_milestone: row.is_milestone,
    is_critical: row.is_critical,
    deleted_at: row.deleted_at,
  };
}

function dependencyPicture(row: ActivityDependency | DependencyVersion) {
  const dependencyId = "dependency_id" in row ? row.dependency_id : row.id;
  return {
    dependency_id: dependencyId,
    predecessor_activity_id: row.predecessor_activity_id,
    successor_activity_id: row.successor_activity_id,
    type: row.type,
    lag_days: row.lag_days,
    deleted_at: row.deleted_at,
  };
}

function fingerprintPictures(activities: ReturnType<typeof activityPicture>[], dependencies: ReturnType<typeof dependencyPicture>[]): string {
  const byId = <T extends { activity_id?: string; dependency_id?: string }>(rows: T[], key: "activity_id" | "dependency_id") =>
    [...rows].sort((a, b) => String(a[key]).localeCompare(String(b[key])));
  return JSON.stringify({
    activities: byId(activities, "activity_id"),
    dependencies: byId(dependencies, "dependency_id"),
  });
}

export function nextVersionNumber(state: PlatformState, scheduleId: string): number {
  const nums = state.scheduleVersions.filter((v) => v.schedule_id === scheduleId).map((v) => v.version_number);
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

/** Keep v{major}.{minor} and bump minor; otherwise v{version_number}. */
export function nextVersionLabel(currentLabel: string, nextNumber: number): string {
  const m = /^v(\d+)\.(\d+)$/i.exec(currentLabel.trim());
  if (m) return `v${m[1]}.${Number(m[2]) + 1}`;
  return `v${nextNumber}`;
}

export function partitionScheduleVersions(
  versions: ScheduleVersion[],
  scheduleId: string,
): { current: ScheduleVersion | null; previous: ScheduleVersion[] } {
  const list = versions
    .filter((v) => v.schedule_id === scheduleId)
    .sort((a, b) => b.version_number - a.version_number || b.created_at.localeCompare(a.created_at));
  const current = list.find((v) => v.is_current) ?? null;
  const previous = current ? list.filter((v) => v.id !== current.id) : list;
  return { current, previous };
}

export function isScheduleDirty(state: PlatformState, scheduleId: string): boolean {
  const schedule = state.schedules.find((s) => s.id === scheduleId);
  const currentId = schedule?.current_version_id;
  if (!currentId) return true;
  const live = workingSlice(state, scheduleId);
  const liveFp = fingerprintPictures(live.activities.map(activityPicture), live.dependencies.map(dependencyPicture));
  const committedActs = state.activityVersions.filter((v) => v.schedule_version_id === currentId);
  const committedDeps = state.dependencyVersions.filter((v) => v.schedule_version_id === currentId);
  const committedFp = fingerprintPictures(committedActs.map(activityPicture), committedDeps.map(dependencyPicture));
  return liveFp !== committedFp;
}

/** Audit new_value for schedule.committed — identifies the version, not the snapshot payload. */
export function scheduleCommittedAuditValue(version: Pick<ScheduleVersion, "id" | "version_label">): string {
  return `${version.id}|${version.version_label}`;
}

export function activityToVersion(activity: Activity, scheduleVersionId: string): ActivityVersion {
  return {
    id: `aver_${scheduleVersionId}_${activity.id}`,
    schedule_version_id: scheduleVersionId,
    activity_id: activity.id,
    code: activity.code,
    name: activity.name,
    parent_id: activity.parent_id,
    start_date: activity.start_date,
    finish_date: activity.finish_date,
    planned_start: activity.planned_start,
    planned_finish: activity.planned_finish,
    actual_start: activity.actual_start,
    actual_finish: activity.actual_finish,
    percent_complete: activity.percent_complete,
    status: activity.status,
    is_milestone: activity.is_milestone,
    is_critical: activity.is_critical,
    deleted_at: activity.deleted_at,
  };
}

export function dependencyToVersion(dep: ActivityDependency, scheduleVersionId: string): DependencyVersion {
  return {
    id: `dver_${scheduleVersionId}_${dep.id}`,
    schedule_version_id: scheduleVersionId,
    dependency_id: dep.id,
    predecessor_activity_id: dep.predecessor_activity_id,
    successor_activity_id: dep.successor_activity_id,
    type: dep.type,
    lag_days: dep.lag_days,
    deleted_at: dep.deleted_at,
  };
}

type CaptureState = Pick<PlatformState, "schedules" | "activities" | "dependencies">;

export function captureScheduleVersion(
  state: CaptureState,
  scheduleId: string,
  meta: {
    id: string;
    version_number: number;
    version_label: string;
    created_by: string;
    created_at: string;
    notes: string | null;
    is_current: boolean;
  },
): {
  version: ScheduleVersion;
  activityVersions: ActivityVersion[];
  dependencyVersions: DependencyVersion[];
} {
  const schedule = state.schedules.find((s) => s.id === scheduleId);
  if (!schedule) {
    throw new Error(`Schedule ${scheduleId} not found.`);
  }
  const ids = new Set(state.activities.filter((a) => a.schedule_id === scheduleId).map((a) => a.id));
  const activities = state.activities.filter((a) => a.schedule_id === scheduleId);
  const dependencies = state.dependencies.filter(
    (d) => ids.has(d.predecessor_activity_id) || ids.has(d.successor_activity_id),
  );
  const version: ScheduleVersion = {
    id: meta.id,
    schedule_id: scheduleId,
    version_number: meta.version_number,
    version_label: meta.version_label,
    created_by: meta.created_by,
    created_at: meta.created_at,
    data_date: schedule.data_date,
    notes: meta.notes,
    is_current: meta.is_current,
  };
  return {
    version,
    activityVersions: activities.map((a) => activityToVersion(a, version.id)),
    dependencyVersions: dependencies.map((d) => dependencyToVersion(d, version.id)),
  };
}

export function scheduleCommittedHistory(
  state: Pick<PlatformState, "schedules" | "users">,
  version: ScheduleVersion,
): Omit<ActivityHistory, "id"> {
  const schedule = state.schedules.find((s) => s.id === version.schedule_id)!;
  const user = state.users.find((u) => u.id === version.created_by);
  return {
    activity_id: null,
    project_id: schedule.project_id,
    schedule_id: version.schedule_id,
    user_id: version.created_by,
    user_name: user?.name ?? version.created_by,
    action: "schedule.committed",
    field_name: "schedule_version_id",
    old_value: null,
    new_value: scheduleCommittedAuditValue(version),
    reason: null,
    created_at: version.created_at,
  };
}
