import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { prisma } from "./prisma.js";

export const SESSION_COOKIE_NAME = "forma_session";
export const SESSION_EXPIRY_HOURS = 24 * 7;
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

export async function hashPassword(password: string) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

function toSessionUser(row: { id: string; name: string; email: string; role: string }): SessionUser {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export async function validateCredentials(email: string, password: string): Promise<SessionUser | null> {
  const row = await prisma.user.findUnique({ where: { email } });
  if (!row || !(await verifyPassword(password, row.passwordHash))) return null;
  return toSessionUser(row);
}

export async function createSession(userId: string, res: Response) {
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + SESSION_EXPIRY_HOURS);
  const session = await prisma.session.create({ data: { userId, expiresAt } });
  res.cookie(SESSION_COOKIE_NAME, session.id, {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return session;
}

export async function destroySession(req: Request, res: Response) {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (sessionId) {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
  }
  res.clearCookie(SESSION_COOKIE_NAME, { httpOnly: true, sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", secure: process.env.NODE_ENV === "production", path: "/" });
}

export async function getCurrentUser(req: Request): Promise<SessionUser | null> {
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (!sessionId) return null;
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) return null;
  if (new Date() > session.expiresAt) {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
    return null;
  }
  const row = await prisma.user.findUnique({ where: { id: session.userId } });
  return row ? toSessionUser(row) : null;
}

export async function requireAuth(req: Request): Promise<SessionUser> {
  const user = await getCurrentUser(req);
  if (!user) throw new HttpError(401, "Not authenticated.");
  return user;
}
