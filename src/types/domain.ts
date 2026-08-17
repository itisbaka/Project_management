export const ActivityStatus = {
  NOT_STARTED: "Not Started",
  ON_TRACK: "On Track",
  AT_RISK: "At Risk",
  DELAYED: "Delayed",
  COMPLETE: "Complete",
} as const;

export type ActivityStatus = (typeof ActivityStatus)[keyof typeof ActivityStatus];

export const DependencyType = {
  FS: "FS",
  SS: "SS",
  FF: "FF",
  SF: "SF",
} as const;

export type DependencyType = (typeof DependencyType)[keyof typeof DependencyType];

export const ProjectRole = {
  PROJECT_MANAGER: "project_manager",
  SITE_ENGINEER: "site_engineer",
  VIEWER: "viewer",
} as const;

export type ProjectRole = (typeof ProjectRole)[keyof typeof ProjectRole];

export type Permission =
  | "activity.view"
  | "activity.create"
  | "activity.edit"
  | "activity.delete"
  | "activity.restore"
  | "activity.update_progress"
  | "activity.manage_dependencies"
  | "activity.view_history"
  | "activity.comment"
  | "plan.view"
  | "plan.create"
  | "plan.edit"
  | "plan.archive"
  | "member.view"
  | "member.manage";

export type HistoryAction =
  | "activity.created"
  | "activity.edited"
  | "activity.deleted"
  | "activity.restored"
  | "progress.changed"
  | "status.changed"
  | "dates.changed"
  | "parent.changed"
  | "owner.changed"
  | "dependency.added"
  | "dependency.removed"
  | "comment.added"
  | "schedule.committed";

export type MembershipAction =
  | "member.added"
  | "member.role_changed"
  | "member.removed"
  | "member.suspended";

export const MemberStatus = {
  ACTIVE: "Active",
  INVITED: "Invited",
  SUSPENDED: "Suspended",
  REMOVED: "Removed",
} as const;
export type MemberStatus = (typeof MemberStatus)[keyof typeof MemberStatus];

export const PlanStatus = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  ARCHIVED: "Archived",
} as const;
export type PlanStatus = (typeof PlanStatus)[keyof typeof PlanStatus];

export interface User {
  id: string;
  name: string;
  email: string;
}
export const TemplateStatus = {
  ACTIVE: "Active",
  ARCHIVED: "Archived",
} as const;

export type TemplateStatus =
  (typeof TemplateStatus)[keyof typeof TemplateStatus];

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: ProjectRole;
  status: MemberStatus;
  joined_at: string;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MembershipHistory {
  id: string;
  project_id: string;
  member_user_id: string;
  performed_by_user_id: string;
  performed_by_name: string;
  action: MembershipAction;
  old_role: string | null;
  new_role: string | null;
  reason: string | null;
  created_at: string;
}

export interface Plan {
  id: string;
  project_id: string;
  schedule_id: string | null;
  name: string;
  description: string;
  status: PlanStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  name: string;
  created_by: string;
  start_date: string;
  finish_date: string;
  created_at: string;
  updated_at: string;
}

export interface Schedule {
  id: string;
  project_id: string;
  name: string;
  data_date: string;
  /** Display label of the current committed version. Synced from ScheduleVersion.version_label on commit — not the pointer. */
  version: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  last_committed_at: string;
  /** Authoritative pointer to the current ScheduleVersion. Must match the row with is_current. */
  current_version_id: string | null;
}

/** Picture of a schedule at an explicit commit. Not an audit log. */
export interface ScheduleVersion {
  id: string;
  schedule_id: string;
  version_number: number;
  /** Stored label (e.g. v3.2). Schedule.version is a copy of the current row's label. */
  version_label: string;
  created_by: string;
  created_at: string;
  data_date: string;
  notes: string | null;
  /** Exactly one true per schedule; that row's id === Schedule.current_version_id. */
  is_current: boolean;
}

/** Activity picture inside a committed ScheduleVersion. Not ActivityHistory. */
export interface ActivityVersion {
  id: string;
  schedule_version_id: string;
  activity_id: string;
  code: string;
  name: string;
  parent_id: string | null;
  start_date: string;
  finish_date: string;
  planned_start: string | null;
  planned_finish: string | null;
  actual_start: string | null;
  actual_finish: string | null;
  percent_complete: number;
  status: ActivityStatus;
  is_milestone: boolean;
  is_critical: boolean;
  deleted_at: string | null;
}

/**
 * Dependency picture for a committed ScheduleVersion.
 * Same fields as ActivityDependency (predecessor, successor, type, lag_days) — not a second model.
 */
export interface DependencyVersion {
  id: string;
  schedule_version_id: string;
  dependency_id: string;
  predecessor_activity_id: string;
  successor_activity_id: string;
  type: DependencyType;
  lag_days: number;
  deleted_at: string | null;
}

export interface Activity {
  id: string;
  schedule_id: string;
  parent_id: string | null;
  code: string;
  name: string;
  /** Current / forecast working dates — Gantt and rollups. */
  start_date: string;
  finish_date: string;
  /** Planning reference only. Not a baseline. Not used by Gantt/rollups. */
  planned_start: string | null;
  planned_finish: string | null;
  /** Actual site dates when known. Never auto-filled from percent complete. */
  actual_start: string | null;
  actual_finish: string | null;
  percent_complete: number;
  status: ActivityStatus;
  is_milestone: boolean;
  is_critical: boolean;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
  deleted_at: string | null;
  deleted_by: string | null;
  deletion_reason: string | null;
}

export interface ActivityDependency {
  id: string;
  predecessor_activity_id: string;
  successor_activity_id: string;
  /** FS | SS | FF | SF. Stored only — does not drive a scheduling engine. */
  type: DependencyType;
  /** Integer calendar-day lag (negative = lead). Stored only — activities are not auto-moved. */
  lag_days: number;
  deleted_at: string | null;
  deleted_by: string | null;
}

export interface ActivityComment {
  id: string;
  activity_id: string;
  user_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface ActivityHistory {
  id: string;
  activity_id: string | null;
  project_id: string;
  schedule_id: string;
  user_id: string;
  user_name: string;
  action: HistoryAction;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  reason: string | null;
  created_at: string;
}

export interface PlatformState {
  users: User[];
  currentUserId: string;
  projects: Project[];
  schedules: Schedule[];
  activities: Activity[];
  dependencies: ActivityDependency[];
  comments: ActivityComment[];
  history: ActivityHistory[];
  plans: Plan[];
  members: ProjectMember[];
  membershipHistory: MembershipHistory[];
  scheduleVersions: ScheduleVersion[];
  activityVersions: ActivityVersion[];
  dependencyVersions: DependencyVersion[];
  recentlyOpenedProjectIds: string[];
  templates: ProjectTemplate[];
  templateSchedules: TemplateSchedule[];
  templateActivities: TemplateActivity[];
  templateDependencies: TemplateDependency[];
}

export interface ActivityRollup {
  start: string;
  finish: string;
  percent: number;
  status: ActivityStatus;
  isCritical: boolean;
  duration: number;
  isLeaf: boolean;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: TemplateStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface TemplateSchedule {
  id: string;
  template_id: string;
  name: string;
}

export interface TemplateActivity {
  id: string;
  schedule_id: string;
  parent_id: string | null;
  code: string;
  name: string;
  duration_days: number | null;
  is_milestone: boolean;
  is_critical: boolean;
  sort_order: number;
}

export interface TemplateDependency {
  id: string;
  schedule_id: string;
  predecessor_activity_id: string;
  successor_activity_id: string;
  type: DependencyType;
  lag_days: number;
}

export type EngineResult<T> =
  | { ok: true; data: T; state: PlatformState }
  | { ok: false; error: string };
