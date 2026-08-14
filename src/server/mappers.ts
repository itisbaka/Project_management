import type {
  Activity,
  ActivityComment,
  ActivityDependency,
  ActivityHistory,
  ActivityVersion,
  DependencyVersion,
  MembershipHistory,
  Plan,
  Project,
  ProjectMember,
  Schedule,
  ScheduleVersion,
  User,
} from "../types/domain";
import type {
  Activity as DbActivity,
  ActivityComment as DbComment,
  ActivityDependency as DbDep,
  ActivityHistory as DbHistory,
  ActivityVersion as DbActivityVersion,
  DependencyVersion as DbDepVersion,
  MembershipHistory as DbMembershipHistory,
  Plan as DbPlan,
  Project as DbProject,
  ProjectMember as DbMember,
  Schedule as DbSchedule,
  ScheduleVersion as DbScheduleVersion,
  User as DbUser,
} from "@prisma/client";

export function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export function reqIso(value: Date): string {
  return value.toISOString();
}

export function toUser(row: DbUser): User {
  return { id: row.id, name: row.name, email: row.email };
}

export function toProject(row: DbProject): Project {
  return {
    id: row.id,
    name: row.name,
    created_by: row.createdBy,
    start_date: row.startDate,
    finish_date: row.finishDate,
    created_at: reqIso(row.createdAt),
    updated_at: reqIso(row.updatedAt),
  };
}

export function toMember(row: DbMember): ProjectMember {
  return {
    id: row.id,
    project_id: row.projectId,
    user_id: row.userId,
    role: row.role as ProjectMember["role"],
    status: row.status as ProjectMember["status"],
    joined_at: reqIso(row.joinedAt),
    invited_by: row.invitedBy,
    created_at: reqIso(row.createdAt),
    updated_at: reqIso(row.updatedAt),
  };
}

export function toMembershipHistory(row: DbMembershipHistory): MembershipHistory {
  return {
    id: row.id,
    project_id: row.projectId,
    member_user_id: row.memberUserId,
    performed_by_user_id: row.performedByUserId,
    performed_by_name: row.performedByName,
    action: row.action as MembershipHistory["action"],
    old_role: row.oldRole,
    new_role: row.newRole,
    reason: row.reason,
    created_at: reqIso(row.createdAt),
  };
}

export function toPlan(row: DbPlan): Plan {
  return {
    id: row.id,
    project_id: row.projectId,
    schedule_id: row.scheduleId,
    name: row.name,
    description: row.description,
    status: row.status as Plan["status"],
    created_by: row.createdBy,
    created_at: reqIso(row.createdAt),
    updated_at: reqIso(row.updatedAt),
  };
}

export function toSchedule(row: DbSchedule): Schedule {
  return {
    id: row.id,
    project_id: row.projectId,
    name: row.name,
    data_date: row.dataDate,
    version: row.version,
    created_by: row.createdBy,
    created_at: reqIso(row.createdAt),
    updated_at: reqIso(row.updatedAt),
    last_committed_at: reqIso(row.lastCommittedAt),
    current_version_id: row.currentVersionId,
  };
}

export function toScheduleVersion(row: DbScheduleVersion): ScheduleVersion {
  return {
    id: row.id,
    schedule_id: row.scheduleId,
    version_number: row.versionNumber,
    version_label: row.versionLabel,
    created_by: row.createdBy,
    created_at: reqIso(row.createdAt),
    data_date: row.dataDate,
    notes: row.notes,
    is_current: row.isCurrent,
  };
}

export function toActivity(row: DbActivity): Activity {
  return {
    id: row.id,
    schedule_id: row.scheduleId,
    parent_id: row.parentId,
    code: row.code,
    name: row.name,
    start_date: row.startDate,
    finish_date: row.finishDate,
    planned_start: row.plannedStart,
    planned_finish: row.plannedFinish,
    actual_start: row.actualStart,
    actual_finish: row.actualFinish,
    percent_complete: row.percentComplete,
    status: row.status as Activity["status"],
    is_milestone: row.isMilestone,
    is_critical: row.isCritical,
    created_at: reqIso(row.createdAt),
    updated_at: reqIso(row.updatedAt),
    created_by: row.createdBy,
    updated_by: row.updatedBy,
    deleted_at: iso(row.deletedAt),
    deleted_by: row.deletedBy,
    deletion_reason: row.deletionReason,
  };
}

export function toDependency(row: DbDep): ActivityDependency {
  return {
    id: row.id,
    predecessor_activity_id: row.predecessorActivityId,
    successor_activity_id: row.successorActivityId,
    type: row.type as ActivityDependency["type"],
    lag_days: row.lagDays,
    deleted_at: iso(row.deletedAt),
    deleted_by: row.deletedBy,
  };
}

export function toComment(row: DbComment): ActivityComment {
  return {
    id: row.id,
    activity_id: row.activityId,
    user_id: row.userId,
    author_name: row.authorName,
    body: row.body,
    created_at: reqIso(row.createdAt),
  };
}

export function toHistory(row: DbHistory): ActivityHistory {
  return {
    id: row.id,
    activity_id: row.activityId,
    project_id: row.projectId,
    schedule_id: row.scheduleId,
    user_id: row.userId,
    user_name: row.userName,
    action: row.action as ActivityHistory["action"],
    field_name: row.fieldName,
    old_value: row.oldValue,
    new_value: row.newValue,
    reason: row.reason,
    created_at: reqIso(row.createdAt),
  };
}

export function toActivityVersion(row: DbActivityVersion): ActivityVersion {
  return {
    id: row.id,
    schedule_version_id: row.scheduleVersionId,
    activity_id: row.activityId,
    code: row.code,
    name: row.name,
    parent_id: row.parentId,
    start_date: row.startDate,
    finish_date: row.finishDate,
    planned_start: row.plannedStart,
    planned_finish: row.plannedFinish,
    actual_start: row.actualStart,
    actual_finish: row.actualFinish,
    percent_complete: row.percentComplete,
    status: row.status as ActivityVersion["status"],
    is_milestone: row.isMilestone,
    is_critical: row.isCritical,
    deleted_at: iso(row.deletedAt),
  };
}

export function toDependencyVersion(row: DbDepVersion): DependencyVersion {
  return {
    id: row.id,
    schedule_version_id: row.scheduleVersionId,
    dependency_id: row.dependencyId,
    predecessor_activity_id: row.predecessorActivityId,
    successor_activity_id: row.successorActivityId,
    type: row.type as DependencyVersion["type"],
    lag_days: row.lagDays,
    deleted_at: iso(row.deletedAt),
  };
}

