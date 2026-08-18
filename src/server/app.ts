import {
  addComment,
  addDependency,
  addProjectMember,
  changeMemberRole,
  commitSchedule,
  createActivity,
  createPlan,
  deleteActivity,
  isScheduleDirty,
  removeDependency,
  removeProjectMember,
  restoreActivity,
  scheduleVersionPicture,
  updateActivity,
  updatePlan,
  versionsForSchedule,
} from "../services/engine";
import {
  type DependencyType,
  type Plan,
  MemberStatus,
  ProjectRole,
} from "../types/domain";
import {
  HttpError,
  SESSION_COOKIE_NAME,
  SESSION_EXPIRY_HOURS,
  createSession,
  headerValue,
  invalidateSession,
  requireAuth,
  requireProjectMember,
  validateCredentials,
} from "./auth";
import {
  projectIdForActivity,
  projectIdForDependency,
  projectIdForMember,
  projectIdForPlan,
  projectIdForSchedule,
  projectIdForScheduleVersion,
} from "./auth";
import { loadAllUsers, loadProjectState, loadUserWorkspace } from "./stateLoader";
import { httpStatusForEngineError, runEngine } from "./runEngine";
import { prisma } from "./db";
import { toUser } from "./mappers";

export type ApiRequest = {
  method: string;
  path: string;
  headers: Record<string, string | undefined>;
  body: unknown;
};

export type ApiResponse = {
  status: number;
  body: unknown;
  setCookie?: string;
  clearCookie?: string;
};
function json(
  status: number,
  body: unknown,
  options?: { setCookie?: string; clearCookie?: string },
): ApiResponse {
  return {
    status,
    body,
    setCookie: options?.setCookie,
    clearCookie: options?.clearCookie,
  };
}
function match(path: string, pattern: string): Record<string, string> | null {
  const a = path.split("/").filter(Boolean);
  const b = pattern.split("/").filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < b.length; i++) {
    if (b[i].startsWith(":")) params[b[i].slice(1)] = decodeURIComponent(a[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

function readBody<T>(body: unknown): T {
  return (body ?? {}) as T;
}

function engineFail(error: string): ApiResponse {
  return json(httpStatusForEngineError(error), { ok: false, error });
}

export async function dispatch(req: ApiRequest): Promise<ApiResponse> {
  try {
    return await route(req);
  } catch (error) {
    if (error instanceof HttpError) return json(error.status, { ok: false, error: error.message });
    console.error(error);
    return json(500, { ok: false, error: "Unexpected server error." });
  }
}

async function route(req: ApiRequest): Promise<ApiResponse> {
  const { method, path } = req;
  let p: Record<string, string> | null;

  // Auth endpoints
  if (method === "POST" && path === "/api/auth/signup") {
    const input = readBody<{
      name: string;
      email: string;
      password: string;
      password_confirm: string;
    }>(req.body);

    if (!input.name || !input.email || !input.password || !input.password_confirm) {
      throw new HttpError(400, "All fields are required.");
    }

    if (input.password !== input.password_confirm) {
      throw new HttpError(400, "Passwords do not match.");
    }

    if (input.password.length < 8) {
      throw new HttpError(400, "Password must be at least 8 characters.");
    }

    const email = input.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const { hashPassword } = await import("./crypto");

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        name: input.name.trim(),
        email,
        passwordHash,
      },
    });

    const mappedUser = toUser(user);

    // Signup creates the account only.
    // No session and no authentication cookie are created here.
    return json(201, {
      ok: true,
      data: {
        user: mappedUser,
      },
    });
  }

  if (method === "POST" && path === "/api/auth/login") {
    const input = readBody<{
      email: string;
      password: string;
    }>(req.body);

    if (!input.email || !input.password) {
      throw new HttpError(400, "Missing email or password.");
    }

    const user = await validateCredentials(
      input.email.trim().toLowerCase(),
      input.password,
    );

    if (!user) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const session = await createSession(user.id);

    return json(
      200,
      {
        ok: true,
        data: {
          user,
          session: {
            id: session.sessionId,
            expiresAt: session.expiresAt.toISOString(),
          },
        },
      },
      {
        setCookie:
          `${SESSION_COOKIE_NAME}=${encodeURIComponent(session.sessionId)}; ` +
          `HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_EXPIRY_HOURS * 60 * 60}`,
      },
    );
  }
  if (method === "GET" && path === "/api/auth/me") {
    const user = await requireAuth(req.headers);

    return json(200, {
      ok: true,
      data: user,
    });
  }

  if (method === "POST" && path === "/api/auth/logout") {
    const cookies = headerValue(req.headers, "cookie");
    const sessionId = cookies
      ?.split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(`${SESSION_COOKIE_NAME}=`))
      ?.split("=")[1];

    if (sessionId) {
      await invalidateSession(decodeURIComponent(sessionId));
    }

    return json(
      200,
      {
        ok: true,
        data: {
          loggedOut: true,
        },
      },
      {
        clearCookie:
          `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
      },
    );
  }

  if (method === "GET" && path === "/api/session/users") {
    const user = await requireAuth(req.headers);
    return json(200, { ok: true, data: { currentUser: user, users: await loadAllUsers() } });
  }

  if (method === "GET" && path === "/api/session/workspace") {
    const user = await requireAuth(req.headers);
    const state = await loadUserWorkspace(user.id);
    return json(200, { ok: true, data: state });
  }

  if (method === "GET" && path === "/api/projects") {
    const user = await requireAuth(req.headers);
    const state = await loadUserWorkspace(user.id);
    return json(200, { ok: true, data: state.projects });
  }
  if (method === "POST" && path === "/api/projects") {
  const user = await requireAuth(req.headers);

  const input = readBody<{
    name: string;
    start_date: string;
    finish_date: string;
    template_id?: string | null;
  }>(req.body);

  if (!input.name?.trim()) {
    throw new HttpError(400, "Project name is required.");
  }

  if (!input.start_date) {
    throw new HttpError(400, "Project start date is required.");
  }

  if (!input.finish_date) {
    throw new HttpError(400, "Project finish date is required.");
  }

  if (input.finish_date < input.start_date) {
    throw new HttpError(
      400,
      "Project finish date cannot be before the start date.",
    );
  }

  const template = input.template_id
    ? await prisma.projectTemplate.findUnique({
        where: {
          id: input.template_id,
        },
        include: {
          schedule: {
            include: {
              activities: true,
              dependencies: true,
            },
          },
        },
      })
    : null;

  if (input.template_id && !template) {
    throw new HttpError(404, "Project template not found.");
  }

  const projectId = `proj_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const scheduleId = `schedule_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const now = new Date();

  const project = await prisma.$transaction(async (tx) => {
    const createdProject = await tx.project.create({
      data: {
        id: projectId,
        name: input.name.trim(),
        createdBy: user.id,
        startDate: input.start_date,
        finishDate: input.finish_date,
        createdAt: now,
        updatedAt: now,

        members: {
          create: {
            id: `member_${Date.now()}_${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            userId: user.id,
            role: ProjectRole.PROJECT_MANAGER,
            status: MemberStatus.ACTIVE,
            joinedAt: now,
            invitedBy: null,
            createdAt: now,
            updatedAt: now,
          },
        },

        schedules: {
          create: {
            id: scheduleId,
            name: template?.schedule?.name ?? `${input.name.trim()} Schedule`,
            dataDate: input.start_date,
            version: "v1.0",
            createdBy: user.id,
            createdAt: now,
            updatedAt: now,
            lastCommittedAt: now,
          },
        },
      },
    });

    if (template?.schedule) {
      const templateActivities = template.schedule.activities;

      const activityIdMap = new Map<string, string>();

      for (const activity of templateActivities) {
        const newId = `activity_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}`;

        activityIdMap.set(activity.id, newId);

        await tx.activity.create({
          data: {
            id: newId,
            scheduleId,
            parentId: activity.parentId
              ? activityIdMap.get(activity.parentId) ?? null
              : null,
            code: activity.code,
            name: activity.name,
            startDate: input.start_date,
            finishDate: input.finish_date,
            plannedStart: null,
            plannedFinish: null,
            actualStart: null,
            actualFinish: null,
            percentComplete: 0,
            status: "Not Started",
            isMilestone: activity.isMilestone,
            isCritical: activity.isCritical,
            createdAt: now,
            updatedAt: now,
            createdBy: user.id,
            updatedBy: user.id,
            deletedAt: null,
            deletedBy: null,
            deletionReason: null,
          },
        });
      }

      for (const dependency of template.schedule.dependencies) {
        const predecessorId = activityIdMap.get(
          dependency.predecessorActivityId,
        );

        const successorId = activityIdMap.get(
          dependency.successorActivityId,
        );

        if (!predecessorId || !successorId) {
          continue;
        }

        await tx.activityDependency.create({
          data: {
            id: `dependency_${Date.now()}_${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            predecessorActivityId: predecessorId,
            successorActivityId: successorId,
            type: dependency.type,
            lagDays: dependency.lagDays,
            deletedAt: null,
            deletedBy: null,
          },
        });
      }
    }

    return createdProject;
  });

  return json(201, {
    ok: true,
    data: project,
  });
}
  if (method === "GET" && path === "/api/templates") {
    const user = await requireAuth(req.headers);
    const templates = await prisma.projectTemplate.findMany({
      orderBy: {
        updatedAt: "desc",
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        updater: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        schedule: {
          include: {
            activities: true,
            dependencies: true,
          },
        },
      },
    });

    return json(200, {
      ok: true,
      data: {
        templates,
      },
    });
  }
  if (method === "POST" && path === "/api/templates") {
    const input = readBody<{
      name: string;
      description?: string;
      category?: string;
    }>(req.body);

    if (!input.name?.trim()) {
      throw new HttpError(400, "Template name is required.");
    }

    const user = await requireAuth(req.headers);

    const template = await prisma.projectTemplate.create({
  data: {
    id: `template_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    category: input.category?.trim() || null,
    createdBy: user.id,
    updatedBy: user.id,
    status: "Draft",

    schedule: {
      create: {
        id: `template_schedule_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}`,
        name: `${input.name.trim()} Schedule`,
      },
    },
  },
});

    return json(201, {
      ok: true,
      data: template,
    });
  }
  if (method === "POST" && path === "/api/template-activities") {
  const user = await requireAuth(req.headers);

  const input = req.body as {
    scheduleId: string;
    code: string;
    name: string;
    parentId?: string | null;
    durationDays?: number | null;
    isMilestone?: boolean;
    isCritical?: boolean;
    sortOrder?: number;
  };

  const schedule = await prisma.templateSchedule.findUnique({
    where: {
      id: input.scheduleId,
    },
    include: {
      template: true,
    },
  });

  if (!schedule) {
    return json(404, {
      ok: false,
      error: "Template schedule not found.",
    });
  }

  const activity = await prisma.templateActivity.create({
    data: {
      id: `template_activity_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      scheduleId: input.scheduleId,
      parentId: input.parentId ?? null,
      code: input.code.trim(),
      name: input.name.trim(),
      durationDays: input.durationDays ?? null,
      isMilestone: input.isMilestone ?? false,
      isCritical: input.isCritical ?? false,
      sortOrder: input.sortOrder ?? 0,
    },
  });

  return json(200, {
    ok: true,
    data: activity,
  });
}
if (method === "PATCH") {
  const p = match(path, "/api/template-activities/:activityId");

  if (p) {
    const user = await requireAuth(req.headers);

    const input = req.body as {
      code?: string;
      name?: string;
      parentId?: string | null;
      durationDays?: number | null;
      isMilestone?: boolean;
      isCritical?: boolean;
      sortOrder?: number;
    };

    const existing = await prisma.templateActivity.findUnique({
      where: {
        id: p.activityId,
      },
      include: {
        schedule: {
          include: {
            template: true,
          },
        },
      },
    });

    if (!existing) {
      return json(404, {
        ok: false,
        error: "Template activity not found.",
      });
    }

    const activity = await prisma.templateActivity.update({
      where: {
        id: p.activityId,
      },
      data: {
        ...(input.code !== undefined
          ? { code: input.code.trim() }
          : {}),
        ...(input.name !== undefined
          ? { name: input.name.trim() }
          : {}),
        ...(input.parentId !== undefined
          ? { parentId: input.parentId }
          : {}),
        ...(input.durationDays !== undefined
          ? { durationDays: input.durationDays }
          : {}),
        ...(input.isMilestone !== undefined
          ? { isMilestone: input.isMilestone }
          : {}),
        ...(input.isCritical !== undefined
          ? { isCritical: input.isCritical }
          : {}),
        ...(input.sortOrder !== undefined
          ? { sortOrder: input.sortOrder }
          : {}),
      },
    });

    return json(200, {
      ok: true,
      data: activity,
    });
  }
}
if (method === "DELETE") {
  const p = match(path, "/api/template-activities/:activityId");

  if (p) {
    const user = await requireAuth(req.headers);

    const existing = await prisma.templateActivity.findUnique({
      where: {
        id: p.activityId,
      },
    });

    if (!existing) {
      return json(404, {
        ok: false,
        error: "Template activity not found.",
      });
    }

    const activity = await prisma.templateActivity.delete({
      where: {
        id: p.activityId,
      },
    });

    return json(200, {
      ok: true,
      data: activity,
    });
  }
}
  p = match(path, "/api/projects/:projectId");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    await requireProjectMember(user.id, p.projectId);
    const state = await loadProjectState(p.projectId, user.id);
    return json(200, { ok: true, data: state });
  }

  p = match(path, "/api/projects/:projectId/schedules");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    await requireProjectMember(user.id, p.projectId);
    const state = await loadProjectState(p.projectId, user.id);
    return json(200, { ok: true, data: state.schedules });
  }

  p = match(path, "/api/projects/:projectId/plans");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    await requireProjectMember(user.id, p.projectId);
    const state = await loadProjectState(p.projectId, user.id);
    return json(200, { ok: true, data: state.plans });
  }
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    await requireProjectMember(user.id, p.projectId);
    const input = readBody<{
      schedule_id: string | null;
      name: string;
      description: string;
      status: Plan["status"];
    }>(req.body);
    const result = await runEngine(user.id, p.projectId, (s) =>
      createPlan(s, {
        project_id: p!.projectId,
        schedule_id: input.schedule_id ?? null,
        name: input.name,
        description: input.description,
        status: input.status,
      }),
    );
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/projects/:projectId/members");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    await requireProjectMember(user.id, p.projectId);
    const state = await loadProjectState(p.projectId, user.id);
    return json(200, { ok: true, data: state.members });
  }
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    await requireProjectMember(user.id, p.projectId);
    const input = readBody<{ user_id: string; role: ProjectRole }>(req.body);
    const result = await runEngine(user.id, p.projectId, (s) =>
      addProjectMember(s, { project_id: p!.projectId, user_id: input.user_id, role: input.role }),
    );
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/schedules/:scheduleId");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForSchedule(p.scheduleId);
    await requireProjectMember(user.id, projectId);
    const state = await loadProjectState(projectId, user.id);
    const schedule = state.schedules.find((s) => s.id === p!.scheduleId);
    if (!schedule) return json(404, { ok: false, error: "Schedule not found." });
    return json(200, {
      ok: true,
      data: {
        schedule,
        activities: state.activities.filter((a) => a.schedule_id === schedule.id),
        dependencies: state.dependencies,
      },
    });
  }

  p = match(path, "/api/schedules/:scheduleId/activities");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForSchedule(p.scheduleId);
    await requireProjectMember(user.id, projectId);
    const input = readBody<Parameters<typeof createActivity>[1]>(req.body);
    const result = await runEngine(user.id, projectId, (s) =>
      createActivity(s, { ...input, schedule_id: p!.scheduleId }),
    );
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/schedules/:scheduleId/dependencies");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForSchedule(p.scheduleId);
    await requireProjectMember(user.id, projectId);
    const input = readBody<{
      successor_id: string;
      predecessor_id: string;
      type?: DependencyType;
      lag_days?: number;
    }>(req.body);
    const result = await runEngine(user.id, projectId, (s) =>
      addDependency(s, input.successor_id, input.predecessor_id, { type: input.type, lag_days: input.lag_days }),
    );
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/schedules/:scheduleId/versions");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForSchedule(p.scheduleId);
    await requireProjectMember(user.id, projectId);
    const state = await loadProjectState(projectId, user.id);
    return json(200, { ok: true, data: versionsForSchedule(state, p.scheduleId) });
  }

  p = match(path, "/api/schedules/:scheduleId/commit");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForSchedule(p.scheduleId);
    await requireProjectMember(user.id, projectId);
    const before = await loadProjectState(projectId, user.id);
    const dirty = isScheduleDirty(before, p.scheduleId);
    const result = await runEngine(user.id, projectId, (s) => commitSchedule(s, p!.scheduleId));
    if (!result.ok) return engineFail(result.error);
    const after = result.state;
    const current = after.schedules.find((s) => s.id === p!.scheduleId);
    return json(200, {
      ok: true,
      data: {
        committed: dirty,
        message: dirty ? "Working changes committed as a new schedule version." : "Schedule is already up to date.",
        current_version_id: current?.current_version_id ?? null,
        version: current?.version ?? null,
      },
    });
  }

  p = match(path, "/api/schedule-versions/:versionId/picture");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForScheduleVersion(p.versionId);
    await requireProjectMember(user.id, projectId);
    const state = await loadProjectState(projectId, user.id);
    const picture = scheduleVersionPicture(state, p.versionId);
    if (!picture) return json(404, { ok: false, error: "Version not found." });
    return json(200, { ok: true, data: picture });
  }

  p = match(path, "/api/activities/:activityId");
  if (p && method === "PATCH") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForActivity(p.activityId);
    await requireProjectMember(user.id, projectId);
    const patch = readBody<Parameters<typeof updateActivity>[2]>(req.body);
    const result = await runEngine(user.id, projectId, (s) => updateActivity(s, p!.activityId, patch));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/activities/:activityId/delete");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForActivity(p.activityId);
    await requireProjectMember(user.id, projectId);
    const input = readBody<{ reason: string }>(req.body);
    const result = await runEngine(user.id, projectId, (s) => deleteActivity(s, p!.activityId, input.reason ?? ""));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/activities/:activityId/restore");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForActivity(p.activityId);
    await requireProjectMember(user.id, projectId);
    const result = await runEngine(user.id, projectId, (s) => restoreActivity(s, p!.activityId));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/activities/:activityId/comments");
  if (p && method === "GET") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForActivity(p.activityId);
    await requireProjectMember(user.id, projectId);
    const state = await loadProjectState(projectId, user.id);
    return json(200, { ok: true, data: state.comments.filter((c) => c.activity_id === p!.activityId) });
  }
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForActivity(p.activityId);
    await requireProjectMember(user.id, projectId);
    const input = readBody<{ body: string }>(req.body);
    const result = await runEngine(user.id, projectId, (s) => addComment(s, p!.activityId, input.body));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/dependencies/:dependencyId/delete");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForDependency(p.dependencyId);
    await requireProjectMember(user.id, projectId);
    const state = await loadProjectState(projectId, user.id);
    const dep = state.dependencies.find((d) => d.id === p!.dependencyId);
    if (!dep || dep.deleted_at) return json(404, { ok: false, error: "Dependency not found." });
    const result = await runEngine(user.id, projectId, (s) =>
      removeDependency(s, dep.successor_activity_id, dep.predecessor_activity_id),
    );
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/dependencies/remove");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const input = readBody<{ successor_id: string; predecessor_id: string }>(req.body);
    const projectId = await projectIdForActivity(input.successor_id);
    await requireProjectMember(user.id, projectId);
    const result = await runEngine(user.id, projectId, (s) =>
      removeDependency(s, input.successor_id, input.predecessor_id),
    );
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/plans/:planId");
  if (p && method === "PATCH") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForPlan(p.planId);
    await requireProjectMember(user.id, projectId);
    const patch = readBody<Parameters<typeof updatePlan>[2]>(req.body);
    const result = await runEngine(user.id, projectId, (s) => updatePlan(s, p!.planId, patch));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/plans/:planId/archive");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForPlan(p.planId);
    await requireProjectMember(user.id, projectId);
    const result = await runEngine(user.id, projectId, (s) => updatePlan(s, p!.planId, { status: "Archived" }));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/members/:memberId");
  if (p && method === "PATCH") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForMember(p.memberId);
    await requireProjectMember(user.id, projectId);
    const input = readBody<{ role: ProjectRole }>(req.body);
    const result = await runEngine(user.id, projectId, (s) => changeMemberRole(s, p!.memberId, input.role));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  p = match(path, "/api/members/:memberId/remove");
  if (p && method === "POST") {
    const user = await requireAuth(req.headers);
    const projectId = await projectIdForMember(p.memberId);
    await requireProjectMember(user.id, projectId);
    const result = await runEngine(user.id, projectId, (s) => removeProjectMember(s, p!.memberId));
    if (!result.ok) return engineFail(result.error);
    return json(200, { ok: true, data: result.data });
  }

  return json(404, { ok: false, error: "Not found." });
}
