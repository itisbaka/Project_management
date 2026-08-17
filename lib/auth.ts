import "server-only";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";

/*
 * =========================================================
 * AUTHENTICATION
 *
 * Ported from `project_management`'s src/server/auth.ts +
 * src/server/crypto.ts. The original implementation used a
 * hand-rolled HTTP server reading/writing raw cookie headers;
 * this version uses Next.js's cookies() API instead, but the
 * session model (bcrypt password hash + DB-backed session
 * row + HttpOnly cookie) is unchanged.
 * =========================================================
 */

export const SESSION_COOKIE_NAME = "forma_session";
export const SESSION_EXPIRY_HOURS = 24 * 7; // 7 days

const SALT_ROUNDS = 10;

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function toSessionUser(row: {
  id: string;
  name: string;
  email: string;
  role: string;
}): SessionUser {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export async function validateCredentials(
  email: string,
  password: string
): Promise<SessionUser | null> {
  const row = await prisma.user.findUnique({ where: { email } });
  if (!row) return null;

  const isValid = await verifyPassword(password, row.passwordHash);
  if (!isValid) return null;

  return toSessionUser(row);
}

export async function createSession(userId: string) {
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + SESSION_EXPIRY_HOURS);

  const session = await prisma.session.create({
    data: { userId, expiresAt },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, session.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return session;
}

export async function destroySession() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionId) {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {
      // Session may already be gone - that's fine.
    });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

/** Returns the current user, or null if not authenticated. Never throws. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionId) return null;

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
  });
  if (!session) return null;

  if (new Date() > session.expiresAt) {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
    return null;
  }

  const row = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!row) return null;

  return toSessionUser(row);
}

/** Same as getCurrentUser, but throws HttpError(401) when unauthenticated. Use inside API routes. */
export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Not authenticated.");
  return user;
}
