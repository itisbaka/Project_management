import type {
    SchedulerActivity,
    VisibleActivity,
  } from "@/types/scheduler";
  
  export function buildActivityTree(
    activities: SchedulerActivity[]
  ): SchedulerActivity[] {
    const map = new Map<string, SchedulerActivity>();
  
    for (const activity of activities) {
      map.set(activity.id, {
        ...activity,
        children: [],
      });
    }
  
    const roots: SchedulerActivity[] = [];
  
    for (const activity of map.values()) {
      if (activity.parentId) {
        const parent = map.get(activity.parentId);
  
        if (parent) {
          parent.children ??= [];
          parent.children.push(activity);
        }
      } else {
        roots.push(activity);
      }
    }
  
    for (const activity of map.values()) {
      activity.children?.sort(
        (a, b) => a.rowNumber - b.rowNumber
      );
    }
  
    roots.sort(
      (a, b) => a.rowNumber - b.rowNumber
    );
  
    return roots;
  }
  
  export function flattenVisibleActivities(
    roots: SchedulerActivity[],
    expandedIds: Set<string>
  ): VisibleActivity[] {
    const result: VisibleActivity[] = [];
  
    function visit(
      activity: SchedulerActivity,
      depth: number
    ) {
      result.push({
        ...activity,
        depth,
      });
  
      if (
        activity.children &&
        expandedIds.has(activity.id)
      ) {
        for (const child of activity.children) {
          visit(child, depth + 1);
        }
      }
    }
  
    for (const root of roots) {
      visit(root, 0);
    }
  
    return result;
  }