import type { NextFunction, Request, Response } from "express";
import { getCurrentUser } from "./auth.js";

export async function requireAuthMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      res.status(401).json({ ok: false, error: "Not authenticated." });
      return;
    }
    res.locals.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
