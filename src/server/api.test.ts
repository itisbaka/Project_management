import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { seedDatabase } from "../../prisma/seed.ts";
import { dispatch } from "./app";
import { prisma } from "./db";
import { createSession, SESSION_COOKIE_NAME } from "./auth";
import process from "node:process";

function loadDotEnv() {
  try {
    const text = readFileSync(".env", "utf8");

    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();

      if (!trimmed || trimmed.startsWith("#")) continue;

      const eq = trimmed.indexOf("=");

      if (eq === -1) continue;

      const key = trimmed.slice(0, eq);
      let value = trimmed.slice(eq + 1);

      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }

      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch {
    /* .env is required for local integration tests */
  }
}

loadDotEnv();

/**
 * Create a real database-backed session for the requested test user.
 *
 * This intentionally uses the same session mechanism as the application
 * instead of the old x-demo-user-id authentication shortcut.
 */
async function createTestSession(userId: string): Promise<string> {
  const session = await createSession(userId);
  return session.sessionId;
}

/**
 * Dispatch an API request as a specific authenticated user.
 *
 * The production API authenticates through the session cookie, so the
 * integration tests must send the same cookie.
 */
async function call(
  userId: string | null,
  method: string,
  path: string,
  body?: unknown,
) {
  if (!userId) {
    return dispatch({
      method,
      path,
      headers: {},
      body,
    });
  }

  const sessionId = await createTestSession(userId);

  return dispatch({
    method,
    path,
    headers: {
      cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
    },
    body,
  });
}

beforeEach(async () => {
  // Sessions are test state and should not leak between tests.
  await prisma.session.deleteMany();

  // Restore the seeded project/user/activity state.
  await seedDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("API membership", () => {
  it("GET projects as Mehta includes Tower and Riverside, not Hillview", async () => {
    const res = await call("user_mehta", "GET", "/api/projects");

    expect(res.status).toBe(200);

    const ids = (res.body as { data: { id: string }[] }).data.map(
      (p) => p.id,
    );

    expect(ids).toEqual(
      expect.arrayContaining(["proj_1", "proj_2"]),
    );

    expect(ids).not.toContain("proj_3");
  });

  it("GET projects as Kumar returns only Hillview", async () => {
    const res = await call("user_kumar", "GET", "/api/projects");

    expect(res.status).toBe(200);

    const ids = (res.body as { data: { id: string }[] }).data.map(
      (p) => p.id,
    );

    expect(ids).toEqual(["proj_3"]);
  });

  it("Kumar cannot access Tower project details", async () => {
    const res = await call(
      "user_kumar",
      "GET",
      "/api/projects/proj_1",
    );

    expect(res.status).toBe(403);

    expect(JSON.stringify(res.body)).not.toMatch(
      /Residential Tower/i,
    );
  });

  it("missing session is 401", async () => {
    const res = await call(
      null,
      "GET",
      "/api/projects",
    );

    expect(res.status).toBe(401);
  });

  it("version picture is membership-gated", async () => {
    const res = await call(
      "user_kumar",
      "GET",
      "/api/schedule-versions/sver_sch_1_1/picture",
    );

    expect(res.status).toBe(403);
  });
});

describe("API activity permissions", () => {
  it("Viewer cannot update activity", async () => {
    const res = await call(
      "user_kumar",
      "PATCH",
      "/api/activities/act_sch_3_01_01",
      {
        name: "Nope",
      },
    );

    expect(res.status).toBe(403);
  });

  it("PM can update activity", async () => {
    const res = await call(
      "user_mehta",
      "PATCH",
      "/api/activities/act_sch_1_03_01",
      {
        name: "Column Reinforcement (updated)",
      },
    );

    expect(res.status).toBe(200);

    const row = await prisma.activity.findUnique({
      where: {
        id: "act_sch_1_03_01",
      },
    });

    expect(row?.name).toBe(
      "Column Reinforcement (updated)",
    );
  });

  it("SE can update progress", async () => {
    const res = await call(
      "user_nair",
      "PATCH",
      "/api/activities/act_sch_1_03_01",
      {
        percent_complete: 55,
      },
    );

    expect(res.status).toBe(200);

    const row = await prisma.activity.findUnique({
      where: {
        id: "act_sch_1_03_01",
      },
    });

    expect(row?.percentComplete).toBe(55);
  });
});

describe("API schedule commit", () => {
  it("clean commit creates no version", async () => {
    const before = await prisma.scheduleVersion.count({
      where: {
        scheduleId: "sch_1",
      },
    });

    const audits = await prisma.activityHistory.count({
      where: {
        scheduleId: "sch_1",
        action: "schedule.committed",
      },
    });

    const res = await call(
      "user_mehta",
      "POST",
      "/api/schedules/sch_1/commit",
    );

    expect(res.status).toBe(200);

    expect(
      (res.body as { data: { committed: boolean } }).data.committed,
    ).toBe(false);

    expect(
      await prisma.scheduleVersion.count({
        where: {
          scheduleId: "sch_1",
        },
      }),
    ).toBe(before);

    expect(
      await prisma.activityHistory.count({
        where: {
          scheduleId: "sch_1",
          action: "schedule.committed",
        },
      }),
    ).toBe(audits);
  });

  it("SE can commit a dirty schedule as exactly one version", async () => {
    await call(
      "user_nair",
      "PATCH",
      "/api/activities/act_sch_1_03_01",
      {
        percent_complete: 61,
      },
    );

    const before = await prisma.scheduleVersion.count({
      where: {
        scheduleId: "sch_1",
      },
    });

    const audits = await prisma.activityHistory.count({
      where: {
        scheduleId: "sch_1",
        action: "schedule.committed",
      },
    });

    const res = await call(
      "user_nair",
      "POST",
      "/api/schedules/sch_1/commit",
    );

    expect(res.status).toBe(200);

    expect(
      (res.body as { data: { committed: boolean } }).data.committed,
    ).toBe(true);

    expect(
      await prisma.scheduleVersion.count({
        where: {
          scheduleId: "sch_1",
        },
      }),
    ).toBe(before + 1);

    expect(
      await prisma.activityHistory.count({
        where: {
          scheduleId: "sch_1",
          action: "schedule.committed",
        },
      }),
    ).toBe(audits + 1);

    const current = await prisma.schedule.findUnique({
      where: {
        id: "sch_1",
      },
    });

    const currentRow = await prisma.scheduleVersion.findFirst({
      where: {
        scheduleId: "sch_1",
        isCurrent: true,
      },
    });

    expect(current?.currentVersionId).toBe(
      currentRow?.id,
    );
  });

  it("comments do not make the schedule dirty", async () => {
    const before = await prisma.scheduleVersion.count({
      where: {
        scheduleId: "sch_1",
      },
    });

    const comment = await call(
      "user_mehta",
      "POST",
      "/api/activities/act_sch_1_03_01/comments",
      {
        body: "Field note only",
      },
    );

    expect(comment.status).toBe(200);

    const res = await call(
      "user_mehta",
      "POST",
      "/api/schedules/sch_1/commit",
    );

    expect(res.status).toBe(200);

    expect(
      (res.body as { data: { committed: boolean } }).data.committed,
    ).toBe(false);

    expect(
      await prisma.scheduleVersion.count({
        where: {
          scheduleId: "sch_1",
        },
      }),
    ).toBe(before);

    expect(
      await prisma.activityComment.count({
        where: {
          activityId: "act_sch_1_03_01",
          body: "Field note only",
        },
      }),
    ).toBe(1);
  });
});

describe("API persistence", () => {
  it("activity soft delete persists", async () => {
    const res = await call(
      "user_mehta",
      "POST",
      "/api/activities/act_sch_1_04_02/delete",
      {
        reason: "test",
      },
    );

    expect(res.status).toBe(200);

    const row = await prisma.activity.findUnique({
      where: {
        id: "act_sch_1_04_02",
      },
    });

    expect(row?.deletedAt).not.toBeNull();
  });

  it("dependency soft delete persists", async () => {
    const live = await prisma.activityDependency.findFirst({
      where: {
        successorActivityId: "act_sch_1_04_01",
        deletedAt: null,
      },
    });

    expect(live).toBeTruthy();

    const res = await call(
      "user_mehta",
      "POST",
      `/api/dependencies/${live!.id}/delete`,
    );

    expect(res.status).toBe(200);

    const row = await prisma.activityDependency.findUnique({
      where: {
        id: live!.id,
      },
    });

    expect(row?.deletedAt).not.toBeNull();
  });

  it("plan CRUD permissions", async () => {
    const denied = await call(
      "user_kumar",
      "POST",
      "/api/projects/proj_3/plans",
      {
        name: "Not allowed",
        description: "x",
        status: "Draft",
        schedule_id: "sch_3",
      },
    );

    expect(denied.status).toBe(403);

    const created = await call(
      "user_mehta",
      "POST",
      "/api/projects/proj_1/plans",
      {
        name: "Lookahead notes",
        description: "PM plan",
        status: "Draft",
        schedule_id: "sch_1",
      },
    );

    expect(created.status).toBe(200);
  });

  it("transaction rollback when engine operation fails", async () => {
    const historyBefore =
      await prisma.activityHistory.count();

    const depsBefore =
      await prisma.activityDependency.count({
        where: {
          deletedAt: null,
        },
      });

    const res = await call(
      "user_mehta",
      "POST",
      "/api/schedules/sch_1/dependencies",
      {
        successor_id: "act_sch_1_02_01",
        predecessor_id: "act_sch_1_02_02",
      },
    );

    expect(res.status).toBeGreaterThanOrEqual(400);

    expect(
      await prisma.activityHistory.count(),
    ).toBe(historyBefore);

    expect(
      await prisma.activityDependency.count({
        where: {
          deletedAt: null,
        },
      }),
    ).toBe(depsBefore);
  });
});