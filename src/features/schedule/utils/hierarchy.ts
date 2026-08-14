import type { Activity } from "../../../types/domain";

export function getChildren(activities: Activity[], parentId: string | null): Activity[] {
  return activities.filter((a) => !a.deleted_at && a.parent_id === parentId);
}

export function isLeaf(activities: Activity[], id: string): boolean {
  return !activities.some((a) => !a.deleted_at && a.parent_id === id);
}

export function getDescendantIds(activities: Activity[], id: string): string[] {
  const out: string[] = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    getChildren(activities, cur).forEach((c) => {
      out.push(c.id);
      stack.push(c.id);
    });
  }
  return out;
}

export function getAncestorIds(activities: Activity[], id: string): string[] {
  const out: string[] = [];
  let cur = activities.find((a) => a.id === id);
  while (cur?.parent_id) {
    out.push(cur.parent_id);
    cur = activities.find((a) => a.id === cur!.parent_id);
  }
  return out;
}

export function wouldCreateHierarchyCycle(
  activities: Activity[],
  activityId: string,
  newParentId: string | null,
): boolean {
  if (!newParentId) return false;
  if (newParentId === activityId) return true;
  return getDescendantIds(activities, activityId).includes(newParentId);
}

export function nextCode(activities: Activity[], parentId: string | null): string {
  const siblings = getChildren(activities, parentId);
  const n = siblings.length + 1;
  if (!parentId) return String(n).padStart(2, "0");
  const parent = activities.find((a) => a.id === parentId);
  return `${parent?.code ?? "00"}.${String(n).padStart(2, "0")}`;
}
