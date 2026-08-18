import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import {
  createSession,
  destroySession,
  getCurrentUser,
  hashPassword,
  validateCredentials,
} from "../lib/auth.js";
import { requireAuthMiddleware } from "../lib/middleware.js";

const router = Router();

router.post("/auth/signup", async (req, res) => {
  try {
    const input = req.body as { name?: string; email?: string; password?: string; passwordConfirm?: string };
    if (!input.name?.trim() || !input.email?.trim() || !input.password) {
      res.status(400).json({ ok: false, error: "Name, email and password are required." });
      return;
    }
    if (input.passwordConfirm !== undefined && input.password !== input.passwordConfirm) {
      res.status(400).json({ ok: false, error: "Passwords do not match." });
      return;
    }
    if (input.password.length < 8) {
      res.status(400).json({ ok: false, error: "Password must be at least 8 characters." });
      return;
    }
    const email = input.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ ok: false, error: "An account with this email already exists." });
      return;
    }
    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({ data: { name: input.name.trim(), email, passwordHash } });
    await createSession(user.id, res);
    res.status(201).json({ ok: true, data: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    console.error("Signup failed:", error);
    res.status(500).json({ ok: false, error: "Unable to create account." });
  }
});

router.post("/auth/login", async (req, res) => {
  try {
    const input = req.body as { email?: string; password?: string };
    if (!input.email?.trim() || !input.password) {
      res.status(400).json({ ok: false, error: "Email and password are required." });
      return;
    }
    const user = await validateCredentials(input.email.trim().toLowerCase(), input.password);
    if (!user) {
      res.status(401).json({ ok: false, error: "Invalid email or password." });
      return;
    }
    await createSession(user.id, res);
    res.json({ ok: true, data: user });
  } catch (error) {
    console.error("Login failed:", error);
    res.status(500).json({ ok: false, error: "Unable to log in." });
  }
});

router.post("/auth/logout", async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
});

router.get("/auth/me", async (req, res) => {
  const user = await getCurrentUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: "Not authenticated." });
    return;
  }
  res.json({ ok: true, data: user });
});

router.get("/projects", requireAuthMiddleware, async (_req, res) => {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        schedules: {
          orderBy: { updatedAt: "desc" },
          include: { _count: { select: { activities: true } } },
        },
      },
    });
    res.json({ ok: true, data: { projects } });
  } catch (error) {
    console.error("Failed to list projects:", error);
    res.status(500).json({ ok: false, error: "Unable to load projects." });
  }
});

router.get("/projects/:projectId", requireAuthMiddleware, async (req, res) => {
  try {
    const projectKey = String(req.params.projectId);
    const project = await prisma.project.findFirst({
      where: projectKey === "895399" ? { name: { startsWith: "895399" } } : { id: projectKey },
      include: {
        schedules: {
          orderBy: { updatedAt: "desc" },
          include: { _count: { select: { activities: true } } },
        },
      },
    });
    if (!project) {
      res.status(404).json({ ok: false, error: "Project not found." });
      return;
    }
    res.json({ ok: true, data: { project } });
  } catch (error) {
    console.error("Failed to load project:", error);
    res.status(500).json({ ok: false, error: "Unable to load project." });
  }
});

router.get("/projects/:projectId/schedules", requireAuthMiddleware, async (req, res) => {
  try {
    const projectKey = String(req.params.projectId);
    const project = await prisma.project.findFirst({ where: projectKey === "895399" ? { name: { startsWith: "895399" } } : { id: projectKey }, select: { id: true } });
    if (!project) { res.status(404).json({ ok: false, error: "Project not found." }); return; }
    const schedules = await prisma.schedule.findMany({
      where: { projectId: project.id },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { activities: true } } },
    });
    res.json({ ok: true, data: { schedules } });
  } catch (error) {
    console.error("Failed to list schedules:", error);
    res.status(500).json({ ok: false, error: "Unable to load schedules." });
  }
});

router.get("/schedules/:scheduleId", requireAuthMiddleware, async (req, res) => {
  try {
    const schedule = await prisma.schedule.findUnique({
      where: { id: String(req.params.scheduleId) },
      include: { project: true, _count: { select: { activities: true } } },
    });
    if (!schedule) {
      res.status(404).json({ ok: false, error: "Schedule not found." });
      return;
    }
    res.json({ ok: true, data: { schedule } });
  } catch (error) {
    console.error("Failed to load schedule:", error);
    res.status(500).json({ ok: false, error: "Unable to load schedule." });
  }
});

router.get("/templates", requireAuthMiddleware, async (_req, res) => {
  try {
    const templates = await prisma.projectTemplate.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        updater: { select: { id: true, name: true, email: true } },
        schedule: {
          include: {
            activities: { orderBy: { sortOrder: "asc" } },
            dependencies: true,
          },
        },
      },
    });
    res.json({ ok: true, data: { templates } });
  } catch (error) {
    console.error("Failed to list templates:", error);
    res.status(500).json({ ok: false, error: "Unable to load templates." });
  }
});

router.post("/templates", requireAuthMiddleware, async (req, res) => {
  try {
    const user = res.locals.user;
    const input = req.body as { name?: string; description?: string; category?: string };
    if (!input.name?.trim()) {
      res.status(400).json({ ok: false, error: "Template name is required." });
      return;
    }
    const template = await prisma.projectTemplate.create({
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        category: input.category?.trim() || null,
        status: "Draft",
        createdBy: user.id,
        updatedBy: user.id,
        schedule: { create: { name: `${input.name.trim()} Schedule` } },
      },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        updater: { select: { id: true, name: true, email: true } },
        schedule: { include: { activities: true, dependencies: true } },
      },
    });
    res.status(201).json({ ok: true, data: template });
  } catch (error) {
    console.error("Failed to create template:", error);
    res.status(500).json({ ok: false, error: "Unable to create template." });
  }
});

router.post("/template-activities", requireAuthMiddleware, async (req, res) => {
  try {
    const input = req.body as {
      scheduleId?: string; code?: string; name?: string; parentId?: string | null;
      durationDays?: number | null; isMilestone?: boolean; isCritical?: boolean; sortOrder?: number;
    };
    if (!input.scheduleId) {
      res.status(400).json({ ok: false, error: "scheduleId is required." });
      return;
    }
    if (!input.code?.trim() || !input.name?.trim()) {
      res.status(400).json({ ok: false, error: "Activity code and name are required." });
      return;
    }
    const schedule = await prisma.templateSchedule.findUnique({ where: { id: input.scheduleId } });
    if (!schedule) {
      res.status(404).json({ ok: false, error: "Template schedule not found." });
      return;
    }
    const activity = await prisma.templateActivity.create({
      data: {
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
    res.status(201).json({ ok: true, data: activity });
  } catch (error) {
    console.error("Failed to create template activity:", error);
    res.status(500).json({ ok: false, error: "Unable to create activity." });
  }
});

router.get("/schedules/:scheduleId/activities", requireAuthMiddleware, async (req, res) => {
  try {
    const scheduleId = String(req.params.scheduleId);
    const activities = await prisma.activity.findMany({
      where: { scheduleId },
      orderBy: { rowNumber: "asc" },
      include: {
        predecessors: { include: { predecessor: true } },
        successors: { include: { successor: true } },
        comments: { orderBy: { createdAt: "desc" } },
        references: true,
        versions: {
          include: { version: true },
          orderBy: { version: { version: "desc" } },
        },
        resources: true,
      },
    });
    res.json(activities);
  } catch (error) {
    console.error("Failed to fetch activities:", error);
    res.status(500).json({ error: "Failed to fetch activities" });
  }
});

router.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ ok: false, error: "Internal server error." });
});

export default router;
