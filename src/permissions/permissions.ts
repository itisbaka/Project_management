/**
 * Central authorization.
 * Project access (membership) is separate from in-project permissions (role).
 * DEMO ROLE MAPPING ONLY — not production IAM. OQ-007 remains open.
 */

import {
  MemberStatus,
  ProjectRole,
  type Permission,
  type PlatformState,
  type Project,
  type ProjectMember,
} from "../types/domain";

const ROLE_PERMISSIONS: Record<ProjectRole, readonly Permission[]> = {
  [ProjectRole.PROJECT_MANAGER]: [
    "activity.view",
    "activity.create",
    "activity.edit",
    "activity.delete",
    "activity.restore",
    "activity.update_progress",
    "activity.manage_dependencies",
    "activity.view_history",
    "activity.comment",
    "plan.view",
    "plan.create",
    "plan.edit",
    "plan.archive",
    "member.view",
    "member.manage",
  ],
  [ProjectRole.SITE_ENGINEER]: [
    "activity.view",
    "activity.update_progress",
    "activity.view_history",
    "activity.comment",
    "plan.view",
    "member.view",
  ],
  [ProjectRole.VIEWER]: ["activity.view", "activity.view_history", "plan.view", "member.view"],
};

export const DEMO_ROLE_LABELS: Record<ProjectRole, string> = {
  [ProjectRole.PROJECT_MANAGER]: "Project Manager",
  [ProjectRole.SITE_ENGINEER]: "Site Engineer",
  [ProjectRole.VIEWER]: "Viewer",
};

export const ACCESS_DENIED = "You do not have access to this project.";

export function permissionsFor(role: ProjectRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function activeMembership(
  state: PlatformState,
  userId: string,
  projectId: string,
): ProjectMember | null {
  return (
    state.members.find(
      (m) => m.user_id === userId && m.project_id === projectId && m.status === MemberStatus.ACTIVE,
    ) ?? null
  );
}

export function canAccessProject(state: PlatformState, userId: string, projectId: string): boolean {
  const user = state.users.find((u) => u.id === userId);
  const project = state.projects.find((p) => p.id === projectId);
  if (!user || !project) return false;
  return Boolean(activeMembership(state, userId, projectId));
}

export function accessibleProjects(state: PlatformState, userId: string): Project[] {
  const ids = new Set(
    state.members.filter((m) => m.user_id === userId && m.status === MemberStatus.ACTIVE).map((m) => m.project_id),
  );
  return state.projects.filter((p) => ids.has(p.id));
}

/** In-project permission. Always false if the user is not an active member. */
export function can(state: PlatformState, userId: string, permission: Permission, projectId: string): boolean {
  if (!canAccessProject(state, userId, projectId)) return false;
  const membership = activeMembership(state, userId, projectId);
  if (!membership) return false;
  return ROLE_PERMISSIONS[membership.role].includes(permission);
}

const PROGRESS_FIELDS = new Set(["percent_complete", "status"]);
const EDIT_FIELDS = new Set([
  "name",
  "code",
  "parent_id",
  "start_date",
  "finish_date",
  "planned_start",
  "planned_finish",
  "actual_start",
  "actual_finish",
  "is_milestone",
  "is_critical",
]);

export function canPatchActivity(
  state: PlatformState,
  userId: string,
  projectId: string,
  patch: Record<string, unknown>,
): boolean {
  const keys = Object.keys(patch);
  if (keys.length === 0) return can(state, userId, "activity.edit", projectId);
  const needsEdit = keys.some((k) => EDIT_FIELDS.has(k));
  const needsProgress = keys.some((k) => PROGRESS_FIELDS.has(k));
  if (needsEdit && !can(state, userId, "activity.edit", projectId)) return false;
  if (
    needsProgress &&
    !can(state, userId, "activity.update_progress", projectId) &&
    !can(state, userId, "activity.edit", projectId)
  ) {
    return false;
  }
  return canAccessProject(state, userId, projectId);
}
