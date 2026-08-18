import type {
  Activity,
  ProjectRole,
  DependencyType,
  EngineResult,
  Plan,
  PlatformState,
  ProjectMember,
  ProjectTemplate,
  User,
  TemplateActivity,
  Project,
} from "../types/domain";

export const DEMO_USER_STORAGE_KEY = "construction-pm-demo-user";

export function getStoredDemoUserId(): string {
  try {
    return window.localStorage.getItem(DEMO_USER_STORAGE_KEY) ?? "user_mehta";
  } catch {
    return "user_mehta";
  }
}

export function storeDemoUserId(userId: string): void {
  window.localStorage.setItem(DEMO_USER_STORAGE_KEY, userId);
}

async function request<T>(path: string, init?: RequestInit): Promise<{ status: number; payload: { ok: boolean; data?: T; error?: string } }> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const payload = (await res.json()) as { ok: boolean; data?: T; error?: string };
  return { status: res.status, payload };
}
function toResult<T>(
  payload: { ok: boolean; data?: T; error?: string },
  fallback: string,
): EngineResult<T> {
  if (payload.ok && payload.data !== undefined) {
    return {
      ok: true,
      data: payload.data,
      state: undefined as unknown as PlatformState,
    };
  }

  return {
    ok: false,
    error: payload.error ?? fallback,
  };
}

// Auth endpoints
export async function apiSignUp(input: {
  name: string;
  email: string;
  password: string;
  password_confirm: string;
}): Promise<EngineResult<{ user: User }>> {
  const { payload } = await request<{ user: User }>(
    "/api/auth/signup",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );

  return toResult(payload, "Sign up failed.");
}

export async function apiLogIn(input: { email: string; password: string }): Promise<EngineResult<{ user: User; session: { id: string; expiresAt: string } }>> {
  const { payload } = await request<{ user: User; session: { id: string; expiresAt: string } }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return toResult(payload, "Login failed.");
}

export async function apiGetCurrentUser(): Promise<EngineResult<User>> {
  const { payload } = await request<User>("/api/auth/me");
  return toResult(payload, "Could not load current user.");
}

export async function apiLogOut(): Promise<EngineResult<unknown>> {
  const { payload } = await request("/api/auth/logout", { method: "POST" });
  return toResult(payload, "Logout failed.");
}

export async function fetchWorkspace(): Promise<EngineResult<PlatformState>> {
  const { payload } = await request<PlatformState>("/api/session/workspace");
  return toResult(payload, "Could not load workspace.");
}

export async function apiCreateProject(input: {
  name: string;
  start_date: string;
  finish_date: string;
  template_id?: string | null;
}): Promise<EngineResult<Project>> {
  const { payload } = await request<Project>("/api/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return toResult(payload, "Could not create project.");
}

export async function apiGetTemplates(): Promise<
  EngineResult<{ templates: ProjectTemplate[] }>
> {
  const { payload } = await request<{ templates: ProjectTemplate[] }>(
    "/api/templates",
  );

  return toResult(payload, "Could not load project templates.");
}

export async function apiCreateTemplate(input: {
  name: string;
  description?: string;
  category?: string;
}): Promise<EngineResult<ProjectTemplate>> {
  const { payload } = await request<ProjectTemplate>("/api/templates", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return toResult(payload, "Could not create project template.");
}
export async function apiCreateTemplateActivity(input: {
  scheduleId: string;
  code: string;
  name: string;
  parentId?: string | null;
  durationDays?: number | null;
  isMilestone?: boolean;
  isCritical?: boolean;
  sortOrder?: number;
}): Promise<EngineResult<TemplateActivity>> {
  const { payload } = await request<TemplateActivity>(
    "/api/template-activities",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );

  return toResult(payload, "Could not create template activity.");
}

export async function apiUpdateTemplateActivity(
  activityId: string,
  patch: {
    code?: string;
    name?: string;
    parentId?: string | null;
    durationDays?: number | null;
    isMilestone?: boolean;
    isCritical?: boolean;
    sortOrder?: number;
  },
): Promise<EngineResult<TemplateActivity>> {
  const { payload } = await request<TemplateActivity>(
    `/api/template-activities/${activityId}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    },
  );

  return toResult(payload, "Could not update template activity.");
}

export async function apiDeleteTemplateActivity(
  activityId: string,
): Promise<EngineResult<TemplateActivity>> {
  const { payload } = await request<TemplateActivity>(
    `/api/template-activities/${activityId}`,
    {
      method: "DELETE",
    },
  );

  return toResult(payload, "Could not delete template activity.");
}

export async function fetchUsers(): Promise<EngineResult<{ currentUser: User; users: User[] }>> {
  const { payload } = await request<{ currentUser: User; users: User[] }>("/api/session/users");
  return toResult(payload, "Could not load users.");
}

export async function apiCreateActivity(input: Parameters<typeof import("../services/engine").createActivity>[1]): Promise<EngineResult<Activity>> {
  const { payload } = await request<Activity>(`/api/schedules/${input.schedule_id}/activities`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return toResult(payload, "Activity could not be created.");
}

export async function apiUpdateActivity(activityId: string, patch: object): Promise<EngineResult<Activity>> {
  const { payload } = await request<Activity>(`/api/activities/${activityId}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return toResult(payload, "Activity could not be updated.");
}

export async function apiDeleteActivity(activityId: string, reason: string): Promise<EngineResult<Activity>> {
  const { payload } = await request<Activity>(`/api/activities/${activityId}/delete`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  return toResult(payload, "Activity could not be deleted.");
}

export async function apiRestoreActivity(activityId: string): Promise<EngineResult<Activity>> {
  const { payload } = await request<Activity>(`/api/activities/${activityId}/restore`, { method: "POST" });
  return toResult(payload, "Activity could not be restored.");
}

export async function apiAddDependency(
  scheduleId: string,
  successorId: string,
  predecessorId: string,
  options?: { type?: DependencyType; lag_days?: number },
): Promise<EngineResult<unknown>> {
  const { payload } = await request(`/api/schedules/${scheduleId}/dependencies`, {
    method: "POST",
    body: JSON.stringify({
      successor_id: successorId,
      predecessor_id: predecessorId,
      type: options?.type,
      lag_days: options?.lag_days,
    }),
  });
  return toResult(payload, "Dependency could not be added.");
}

export async function apiRemoveDependency(successorId: string, predecessorId: string): Promise<EngineResult<unknown>> {
  const { payload } = await request("/api/dependencies/remove", {
    method: "POST",
    body: JSON.stringify({ successor_id: successorId, predecessor_id: predecessorId }),
  });
  return toResult(payload, "Dependency could not be removed.");
}

export async function apiAddComment(activityId: string, body: string): Promise<EngineResult<unknown>> {
  const { payload } = await request(`/api/activities/${activityId}/comments`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
  return toResult(payload, "Comment could not be added.");
}

export async function apiCommitSchedule(scheduleId: string): Promise<EngineResult<{ committed: boolean; message: string }>> {
  const { payload } = await request<{ committed: boolean; message: string }>(`/api/schedules/${scheduleId}/commit`, {
    method: "POST",
  });
  return toResult(payload, "Schedule could not be updated.");
}

export async function apiCreatePlan(input: {
  project_id: string;
  schedule_id: string | null;
  name: string;
  description: string;
  status: Plan["status"];
}): Promise<EngineResult<Plan>> {
  const { payload } = await request<Plan>(`/api/projects/${input.project_id}/plans`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return toResult(payload, "Plan could not be created.");
}

export async function apiUpdatePlan(planId: string, patch: object): Promise<EngineResult<Plan>> {
  const { payload } = await request<Plan>(`/api/plans/${planId}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return toResult(payload, "Plan could not be updated.");
}

export async function apiAddProjectMember(input: {
  project_id: string;
  user_id: string;
  role: ProjectRole;
}): Promise<EngineResult<ProjectMember>> {
  const { payload } = await request<ProjectMember>(`/api/projects/${input.project_id}/members`, {
    method: "POST",
    body: JSON.stringify({ user_id: input.user_id, role: input.role }),
  });
  return toResult(payload, "Member could not be added.");
}

export async function apiChangeMemberRole(memberId: string, role: ProjectRole): Promise<EngineResult<ProjectMember>> {
  const { payload } = await request<ProjectMember>(`/api/members/${memberId}`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
  return toResult(payload, "Member role could not be changed.");
}

export async function apiRemoveProjectMember(memberId: string): Promise<EngineResult<ProjectMember>> {
  const { payload } = await request<ProjectMember>(`/api/members/${memberId}/remove`, { method: "POST" });
  return toResult(payload, "Member could not be removed.");
}

export async function apiListTemplates(): Promise<
  EngineResult<{
    templates: ProjectTemplate[];
  }>
> {
  const { payload } = await request<{
    templates: ProjectTemplate[];
  }>("/api/templates");

  return toResult(payload, "Failed to load templates.");
}