import type { Activity, ActivityDependency } from "../../../types/domain";

export function activeDependencies(deps: ActivityDependency[]): ActivityDependency[] {
  return deps.filter((d) => !d.deleted_at);
}

export function predecessorsOf(
  deps: ActivityDependency[],
  activityId: string,
): ActivityDependency[] {
  return activeDependencies(deps).filter((d) => d.successor_activity_id === activityId);
}

export function successorsOf(
  deps: ActivityDependency[],
  activityId: string,
): ActivityDependency[] {
  return activeDependencies(deps).filter((d) => d.predecessor_activity_id === activityId);
}

/** True if we can reach toId from fromId following predecessor → successor edges. */
export function canReach(
  deps: ActivityDependency[],
  fromId: string,
  toId: string,
  extra?: { from: string; to: string },
): boolean {
  const bySuccessors: Record<string, string[]> = {};
  activeDependencies(deps).forEach((d) => {
    (bySuccessors[d.predecessor_activity_id] ??= []).push(d.successor_activity_id);
  });
  if (extra) {
    (bySuccessors[extra.from] ??= []).push(extra.to);
  }
  const seen = new Set([fromId]);
  const stack = [fromId];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === toId) return true;
    (bySuccessors[cur] || []).forEach((n) => {
      if (!seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    });
  }
  return false;
}

export function wouldCreateDependencyCycle(
  deps: ActivityDependency[],
  predecessorId: string,
  successorId: string,
): boolean {
  if (predecessorId === successorId) return true;
  return canReach(deps, successorId, predecessorId);
}

export function activitiesInSameSchedule(
  activities: Activity[],
  aId: string,
  bId: string,
): boolean {
  const a = activities.find((x) => x.id === aId);
  const b = activities.find((x) => x.id === bId);
  return Boolean(a && b && a.schedule_id === b.schedule_id && !a.deleted_at && !b.deleted_at);
}
