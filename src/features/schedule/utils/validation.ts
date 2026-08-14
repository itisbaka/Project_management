import { ActivityStatus, DependencyType, type Activity } from "../../../types/domain";
import { getChildren, wouldCreateHierarchyCycle } from "./hierarchy";

export function validateDates(
  start: string,
  finish: string,
  isMilestone: boolean,
): string | null {
  if (!start || !finish) return "Start and finish dates are required.";
  if (start > finish) return "Start date cannot be after finish date.";
  if (isMilestone && start !== finish) return "A milestone must have the same start and finish date (zero duration).";
  return null;
}

/** When both sides of an optional pair are set, start cannot be after finish. */
export function validateOptionalDatePair(
  start: string | null | undefined,
  finish: string | null | undefined,
  label: string,
): string | null {
  if (!start || !finish) return null;
  if (start > finish) return `${label} start date cannot be after ${label} finish date.`;
  return null;
}

export function validatePercent(percent: number): string | null {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return "Percent complete must be between 0 and 100.";
  }
  return null;
}

export function validateProgressStatus(percent: number, status: ActivityStatus): string | null {
  if (percent === 100 && status === ActivityStatus.NOT_STARTED) {
    return "100% complete cannot be combined with Not Started.";
  }
  if (percent === 0 && status === ActivityStatus.COMPLETE) {
    return "0% complete cannot be combined with Complete.";
  }
  return null;
}

export function validateActivityFields(input: {
  name: string;
  start_date: string;
  finish_date: string;
  percent_complete: number;
  status: ActivityStatus;
  is_milestone: boolean;
  planned_start?: string | null;
  planned_finish?: string | null;
  actual_start?: string | null;
  actual_finish?: string | null;
}): string | null {
  if (!input.name.trim()) return "Activity name is required.";
  return (
    validateDates(input.start_date, input.finish_date, input.is_milestone) ||
    validateOptionalDatePair(input.planned_start, input.planned_finish, "Planned") ||
    validateOptionalDatePair(input.actual_start, input.actual_finish, "Actual") ||
    validatePercent(input.percent_complete) ||
    validateProgressStatus(input.percent_complete, input.status)
  );
}

export function validateParent(
  activities: Activity[],
  activityId: string | null,
  parentId: string | null,
  scheduleId: string,
): string | null {
  if (!parentId) return null;
  const parent = activities.find((a) => a.id === parentId && !a.deleted_at);
  if (!parent) return "Parent activity was not found in this schedule.";
  if (parent.schedule_id !== scheduleId) return "Parent must belong to the same schedule.";
  if (parent.is_milestone) return "A milestone cannot contain sub-activities.";
  if (activityId && wouldCreateHierarchyCycle(activities, activityId, parentId)) {
    return "Cannot move an activity under one of its descendants.";
  }
  return null;
}

export function validateMilestoneRole(
  activities: Activity[],
  activityId: string | null,
  isMilestone: boolean,
): string | null {
  if (!isMilestone || !activityId) return null;
  if (getChildren(activities, activityId).length > 0) {
    return "A group activity cannot be a milestone. Remove or re-parent sub-activities first.";
  }
  return null;
}

export function deletionBlockReason(activities: Activity[], activityId: string): string | null {
  const kids = getChildren(activities, activityId);
  if (kids.length > 0) {
    return "This activity contains sub-activities and cannot be deleted until its children are handled.";
  }
  return null;
}

const DEPENDENCY_TYPES = new Set<string>(Object.values(DependencyType));

export function validateDependencyType(type: string): string | null {
  if (!DEPENDENCY_TYPES.has(type)) {
    return "Dependency type must be FS, SS, FF, or SF.";
  }
  return null;
}

/**
 * Integer calendar days. Negative values are stored as lead.
 * This is an implementation choice, not a closed business decision.
 * Values are not applied to activity dates (no CPM / no auto-move).
 */
export function validateLagDays(lagDays: number): string | null {
  if (!Number.isInteger(lagDays) || !Number.isFinite(lagDays)) {
    return "Lag must be a whole number of days.";
  }
  return null;
}
