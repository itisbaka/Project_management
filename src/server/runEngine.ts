import { ACCESS_DENIED } from "../permissions/permissions";
import type { EngineResult, PlatformState } from "../types/domain";
import { persistEngineState } from "./persistence";
import { loadProjectState } from "./stateLoader";

export function httpStatusForEngineError(error: string): number {
  if (error === ACCESS_DENIED) return 403;
  if (/permission/i.test(error)) return 403;
  if (/not found/i.test(error)) return 404;
  if (/circular|already linked|already an active member/i.test(error)) return 409;
  return 400;
}

export async function runEngine<T>(
  userId: string,
  projectId: string,
  op: (state: PlatformState) => EngineResult<T>,
): Promise<EngineResult<T>> {
  const before = await loadProjectState(projectId, userId);
  const result = op(before);
  if (!result.ok) return result;
  await persistEngineState(result.state);
  return result;
}
