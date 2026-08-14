import { MemberStatus, type User } from "../types/domain";
import { prisma } from "./db";
import { toUser } from "./mappers";
import { verifyPassword, generateSessionId } from "./crypto";

export const DEMO_USER_HEADER = "x-demo-user-id";
export const SESSION_COOKIE_NAME = "auth_session";
export const SESSION_EXPIRY_HOURS = 24;

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function headerValue(headers: Record<string, string | undefined>, name: string): string | undefined {
  const want = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === want) return value;
  }
  return undefined;
}

export function cookieValue(
  cookieHeader: string | undefined,
  name: string,
): string | undefined {
  if (!cookieHeader) return undefined;

  for (const cookie of cookieHeader.split(";")) {
    const trimmed = cookie.trim();
    const separator = trimmed.indexOf("=");

    if (separator === -1) continue;

    const key = trimmed.slice(0, separator);
    const value = trimmed.slice(separator + 1);

    if (key === name) {
      return decodeURIComponent(value);
    }
  }

  return undefined;
}

export function createSessionCookie(
  sessionId: string,
  expiresAt: Date,
): string {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Expires=${expiresAt.toUTCString()}`,
  ].join("; ");
}

export function clearSessionCookie(): string {
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ].join("; ");
}

// Session-based authentication
export async function requireAuth(headers: Record<string, string | undefined>): Promise<User> {
  const cookies = headerValue(headers, "cookie");
  const sessionId = cookieValue(cookies, SESSION_COOKIE_NAME);
  
  if (!sessionId) throw new HttpError(401, "Not authenticated.");
  
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) throw new HttpError(401, "Invalid session.");
  
  // Check if session is expired
  if (new Date() > session.expiresAt) {
    await prisma.session.delete({ where: { id: sessionId } });
    throw new HttpError(401, "Session expired.");
  }
  
  const row = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!row) throw new HttpError(401, "User not found.");
  
  return toUser(row);
}

// Demo user authentication (for backward compatibility)
export async function requireDemoUser(headers: Record<string, string | undefined>): Promise<User> {
  const userId = headerValue(headers, DEMO_USER_HEADER)?.trim();
  if (!userId) throw new HttpError(401, "Missing demo user.");
  const row = await prisma.user.findUnique({ where: { id: userId } });
  if (!row) throw new HttpError(401, "Unknown demo user.");
  return toUser(row);
}

export async function createSession(userId: string): Promise<{ sessionId: string; expiresAt: Date }> {
  const sessionId = generateSessionId();
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + SESSION_EXPIRY_HOURS);
  
  await prisma.session.create({
    data: {
      id: sessionId,
      userId,
      expiresAt,
    },
  });
  
  return { sessionId, expiresAt };
}

export async function invalidateSession(sessionId: string): Promise<void> {
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => {
    // Session may not exist, which is fine
  });
}

export async function validateCredentials(email: string, password: string): Promise<User | null> {
  const row = await prisma.user.findUnique({ where: { email } });
  if (!row) return null;
  
  if (!row.passwordHash) return null; // User doesn't have a password set
  
  const isValid = await verifyPassword(password, row.passwordHash);
  if (!isValid) return null;
  
  return toUser(row);
}

export async function requireProjectMember(userId: string, projectId: string): Promise<void> {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new HttpError(404, "Project not found.");
  const membership = await prisma.projectMember.findFirst({
    where: { projectId, userId, status: MemberStatus.ACTIVE },
  });
  if (!membership) throw new HttpError(403, "Access denied");
}

export async function projectIdForSchedule(scheduleId: string): Promise<string> {
  const schedule = await prisma.schedule.findUnique({ where: { id: scheduleId } });
  if (!schedule) throw new HttpError(404, "Schedule not found.");
  return schedule.projectId;
}

export async function projectIdForActivity(activityId: string): Promise<string> {
  const activity = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!activity) throw new HttpError(404, "Activity not found.");
  return projectIdForSchedule(activity.scheduleId);
}

export async function projectIdForPlan(planId: string): Promise<string> {
  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan) throw new HttpError(404, "Plan not found.");
  return plan.projectId;
}

export async function projectIdForMember(memberId: string): Promise<string> {
  const member = await prisma.projectMember.findUnique({ where: { id: memberId } });
  if (!member) throw new HttpError(404, "Member not found.");
  return member.projectId;
}

export async function projectIdForDependency(dependencyId: string): Promise<string> {
  const dep = await prisma.activityDependency.findUnique({ where: { id: dependencyId } });
  if (!dep) throw new HttpError(404, "Dependency not found.");
  return projectIdForActivity(dep.successorActivityId);
}

export async function projectIdForScheduleVersion(versionId: string): Promise<string> {
  const version = await prisma.scheduleVersion.findUnique({ where: { id: versionId } });
  if (!version) throw new HttpError(404, "Version not found.");
  return projectIdForSchedule(version.scheduleId);
}
