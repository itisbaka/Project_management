export type ActivityType =
  | "TASK"
  | "SUMMARY"
  | "MILESTONE";

export type DependencyType =
  | "FS"
  | "SS"
  | "FF"
  | "SF";

/*
 * =========================================================
 * SCHEDULE VERSION
 * =========================================================
 */

export interface SchedulerVersion {
  id: string;

  scheduleId: string;

  version: number;

  importedAt: string;
}

/*
 * =========================================================
 * ACTIVITY DEPENDENCY
 * =========================================================
 */

export interface SchedulerDependency {
  id: string;

  predecessorId: string;

  successorId: string;

  dependencyType: DependencyType;

  lagDays: number;

  /*
   * Included by Prisma when the dependency is
   * loaded with its related activity.
   */

  predecessor?: SchedulerActivity;

  successor?: SchedulerActivity;
}

/*
 * =========================================================
 * ACTIVITY COMMENT
 * =========================================================
 */

export interface SchedulerComment {
  id: string;

  activityId: string;

  authorName: string | null;

  body: string;

  createdAt: string;
}

/*
 * =========================================================
 * ACTIVITY REFERENCE
 * =========================================================
 */

export interface SchedulerReference {
  id: string;

  activityId: string;

  type: string;

  title: string;

  referenceId: string | null;

  url: string | null;
}

/*
 * =========================================================
 * ACTIVITY VERSION
 * =========================================================
 */

export interface SchedulerActivityVersion {
  id: string;

  activityId: string;

  versionId: string;

  startDate: string | null;

  finishDate: string | null;

  percentComplete: number | null;

  durationDays: number | null;

  /*
   * Related ScheduleVersion information.
   */

  version?: SchedulerVersion;
}

/*
 * =========================================================
 * ACTIVITY RESOURCE
 * =========================================================
 */

export interface SchedulerResource {
  id: string;

  activityId: string;

  name: string;

  resourceType: string | null;
}

/*
 * =========================================================
 * MAIN SCHEDULER ACTIVITY
 * =========================================================
 */

export interface SchedulerActivity {
  id: string;

  scheduleId: string;

  rowNumber: number;

  activityId: string | null;

  name: string;

  activityType: ActivityType;

  parentId: string | null;

  plannedStart: string | null;

  plannedFinish: string | null;

  actualStart: string | null;

  actualFinish: string | null;

  startDate: string | null;

  finishDate: string | null;

  durationDays: number | null;

  remainingDurationDays: number | null;

  percentComplete: number;

  isCritical: boolean;

  createdAt: string;

  updatedAt: string;

  /*
   * =======================================================
   * HIERARCHY
   * =======================================================
   */

  children?: SchedulerActivity[];

  /*
   * =======================================================
   * RELATIONSHIPS
   * =======================================================
   */

  predecessors: SchedulerDependency[];

  successors: SchedulerDependency[];

  comments: SchedulerComment[];

  references: SchedulerReference[];

  versions: SchedulerActivityVersion[];

  resources: SchedulerResource[];
}

/*
 * =========================================================
 * VISIBLE ACTIVITY
 * =========================================================
 */

export interface VisibleActivity
  extends SchedulerActivity {
  depth: number;
}