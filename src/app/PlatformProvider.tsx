import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { accessibleProjects, can as canCheck, canAccessProject } from "../permissions/permissions";
import {
  deletedActivitiesForSchedule,
  isScheduleDirty,
  scheduleVersionPicture as scheduleVersionPictureOp,
  versionsForSchedule as versionsForScheduleOp,
} from "../services/engine";
import type {
  Activity,
  ActivityVersion,
  ProjectRole,
  DependencyType,
  DependencyVersion,
  EngineResult,
  Permission,
  Plan,
  PlatformState,
  Project,
  ProjectMember,
  ProjectTemplate,
  Schedule,
  ScheduleVersion,
  TemplateSchedule,
  TemplateActivity,
  TemplateDependency,
  User,
} from "../types/domain";
import { emptyPlatformState } from "./emptyState";
import {
  apiAddComment,
  apiAddDependency,
  apiAddProjectMember,
  apiChangeMemberRole,
  apiCommitSchedule,
  apiCreateActivity,
  apiCreatePlan,
  apiCreateTemplate,
  apiCreateTemplateActivity,
  apiDeleteActivity,
  apiRemoveDependency,
  apiRemoveProjectMember,
  apiRestoreActivity,
  apiUpdateActivity,
  apiUpdatePlan,
  apiGetCurrentUser,
  fetchWorkspace,
  apiGetTemplates,
  apiDeleteTemplateActivity,
  apiUpdateTemplateActivity,
  apiCreateProject,
} from "./apiClient";

type ActivityPatch = Parameters<typeof apiUpdateActivity>[1];
type CreateInput = Parameters<typeof apiCreateActivity>[0];

interface PlatformContextValue {
  ready: boolean;
  state: PlatformState;

  currentUser: User;
  can: (permission: Permission, projectId: string) => boolean;
  canAccessProject: (projectId: string) => boolean;
  accessibleProjects: () => Project[];
  createProject: (
  input: Parameters<typeof apiCreateProject>[0],
) => Promise<EngineResult<Project>>;
  setCurrentUserId: (userId: string) => void;
  markProjectOpened: (projectId: string) => void;
  createActivity: (input: CreateInput) => Promise<EngineResult<Activity>>;
  updateActivity: (activityId: string, patch: ActivityPatch) => Promise<EngineResult<Activity>>;
  deleteActivity: (activityId: string, reason: string) => Promise<EngineResult<Activity>>;
  restoreActivity: (activityId: string) => Promise<EngineResult<Activity>>;
  addDependency: (
    successorId: string,
    predecessorId: string,
    options?: { type?: DependencyType; lag_days?: number },
  ) => Promise<EngineResult<unknown>>;
  removeDependency: (successorId: string, predecessorId: string) => Promise<EngineResult<unknown>>;
  addComment: (activityId: string, body: string) => Promise<EngineResult<unknown>>;
  commitSchedule: (scheduleId: string) => Promise<EngineResult<PlatformState>>;
  isScheduleDirty: (scheduleId: string) => boolean;
  deletedActivities: (scheduleId: string) => Activity[];
  createPlan: (input: Parameters<typeof apiCreatePlan>[0]) => Promise<EngineResult<Plan>>;
  createTemplate: (
    input: Parameters<typeof apiCreateTemplate>[0],
  ) => Promise<EngineResult<ProjectTemplate>>;
  createTemplateActivity: (input: {
    scheduleId: string;
    code: string;
    name: string;
    parentId?: string | null;
    durationDays?: number | null;
    isMilestone?: boolean;
    isCritical?: boolean;
    sortOrder?: number;
  }) => Promise<EngineResult<TemplateActivity>>;
  updateTemplateActivity: (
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
  ) => Promise<EngineResult<TemplateActivity>>;

  deleteTemplateActivity: (
    activityId: string,
  ) => Promise<EngineResult<TemplateActivity>>;
  updatePlan: (planId: string, patch: Parameters<typeof apiUpdatePlan>[1]) => Promise<EngineResult<Plan>>;
  addProjectMember: (input: { project_id: string; user_id: string; role: ProjectRole }) => Promise<EngineResult<ProjectMember>>;
  changeMemberRole: (memberId: string, role: ProjectRole) => Promise<EngineResult<ProjectMember>>;
  removeProjectMember: (memberId: string) => Promise<EngineResult<ProjectMember>>;
  projectById: (id: string) => Project | undefined;
  scheduleForProject: (projectId: string) => Schedule | undefined;
  schedulesForProject: (projectId: string) => Schedule[];
  plansForProject: (projectId: string) => Plan[];
  membersForProject: (projectId: string) => ProjectMember[];
  activitiesForSchedule: (scheduleId: string) => Activity[];
  versionsForSchedule: (scheduleId: string) => ScheduleVersion[];
  scheduleVersionPicture: (versionId: string) => {
    version: ScheduleVersion;
    activities: ActivityVersion[];
    dependencies: DependencyVersion[];
  } | null;
  templates: () => ProjectTemplate[];
  templateSchedules: () => TemplateSchedule[];
  templateActivities: () => TemplateActivity[];
  templateDependencies: () => TemplateDependency[];
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

function withState<T>(result: EngineResult<T>, state: PlatformState): EngineResult<T> {
  if (!result.ok) return result;
  return { ok: true, data: result.data, state };
}

export function PlatformProvider({ children }: { children: ReactNode }) {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [state, setState] = useState<PlatformState>(() => emptyPlatformState(""));
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const load = useCallback(async () => {
    // First, get the authenticated user
    const authResult = await apiGetCurrentUser();
    if (!authResult.ok) {
      setReady(true);
      return;
    }

    const user = authResult.data;
    setAuthUser(user);

    // Then load the workspace for that user
    const [workspaceResult, templatesResult] = await Promise.all([
      fetchWorkspace(),
      apiGetTemplates(),
    ]);

    if (workspaceResult.ok) {
      const next = {
        ...workspaceResult.data,
        templates: templatesResult.ok ? templatesResult.data.templates : [],
        currentUserId: user.id,
        recentlyOpenedProjectIds:
          stateRef.current.recentlyOpenedProjectIds,
      };

      stateRef.current = next;
      setState(next);
      setReady(true);
    } else {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const currentUser = useMemo(() => {
    // Return authenticated user if available, otherwise a placeholder
    // Real components should not access this until authUser is set and ready is true
    if (authUser) {
      return authUser;
    }
    // Placeholder user - only for loading state before authentication completes
    return { id: "", name: "Loading...", email: "" };
  }, [authUser]);

  const markProjectOpened = useCallback((projectId: string) => {
    setState((s) => {
      if (!canAccessProject(s, currentUser.id, projectId)) return s;
      if (s.recentlyOpenedProjectIds[0] === projectId) return s;
      const rest = s.recentlyOpenedProjectIds.filter((id) => id !== projectId);
      return { ...s, recentlyOpenedProjectIds: [projectId, ...rest].slice(0, 8) };
    });
  }, [currentUser.id]);

  const setCurrentUserId = useCallback(
    (_userId: string) => {
      // This is kept for backward compatibility but is no longer the primary mechanism
      // In the new auth model, user switching requires re-authentication via login/logout
      // This function is kept to avoid breaking existing code but does not actually switch users
      console.warn("setCurrentUserId is deprecated. Use login/logout flow instead.");
    },
    [load],
  );

  const run = useCallback(
    async <T,>(op: () => Promise<EngineResult<T>>): Promise<EngineResult<T>> => {
      const result = await op();
      if (result.ok) await load();
      return withState(result, stateRef.current);
    },
    [load],
  );

  const value = useMemo<PlatformContextValue>(
    () => ({
      ready,
      state,
      currentUser,
      templates: () => state.templates,
      templateSchedules: () => state.templateSchedules,
      templateActivities: () => state.templateActivities,
      templateDependencies: () => state.templateDependencies,
      can: (permission, projectId) => canCheck(state, currentUser.id, permission, projectId),
      canAccessProject: (projectId) => canAccessProject(state, currentUser.id, projectId),
      accessibleProjects: () => accessibleProjects(state, currentUser.id),
      setCurrentUserId,
      markProjectOpened,
      createActivity: (input) => run(() => apiCreateActivity(input)),
      updateActivity: (activityId, patch) => run(() => apiUpdateActivity(activityId, patch)),
      deleteActivity: (activityId, reason) => run(() => apiDeleteActivity(activityId, reason)),
      restoreActivity: (activityId) => run(() => apiRestoreActivity(activityId)),
      addDependency: (successorId, predecessorId, options) => {
        const activity = stateRef.current.activities.find((a) => a.id === successorId);
        const scheduleId = activity?.schedule_id;
        if (!scheduleId) {
          return Promise.resolve({ ok: false, error: "Activity not found." });
        }
        return run(() => apiAddDependency(scheduleId, successorId, predecessorId, options));
      },
      removeDependency: (successorId, predecessorId) => run(() => apiRemoveDependency(successorId, predecessorId)),
      addComment: (activityId, body) => run(() => apiAddComment(activityId, body)),
      commitSchedule: async (scheduleId) => {
        const result = await run(() => apiCommitSchedule(scheduleId));
        if (!result.ok) return result;
        return { ok: true, data: stateRef.current, state: stateRef.current };
      },
      isScheduleDirty: (scheduleId) => isScheduleDirty(state, scheduleId),
      deletedActivities: (scheduleId) => deletedActivitiesForSchedule(state, scheduleId),
      createProject: (input) =>
  run(() => apiCreateProject(input)),
      createPlan: (input) => run(() => apiCreatePlan(input)),

      createTemplate: (input) => run(() => apiCreateTemplate(input)),
      createTemplateActivity: (input) =>
        run(() => apiCreateTemplateActivity(input)),
      updateTemplateActivity: (activityId, patch) =>
        run(() => apiUpdateTemplateActivity(activityId, patch)),

      deleteTemplateActivity: (activityId) =>
        run(() => apiDeleteTemplateActivity(activityId)),
      updatePlan: (planId, patch) => run(() => apiUpdatePlan(planId, patch)),
      addProjectMember: (input) => run(() => apiAddProjectMember(input)),
      changeMemberRole: (memberId, role) => run(() => apiChangeMemberRole(memberId, role)),
      removeProjectMember: (memberId) => run(() => apiRemoveProjectMember(memberId)),
      projectById: (id) =>
        canAccessProject(state, currentUser.id, id) ? state.projects.find((p) => p.id === id) : undefined,
      scheduleForProject: (projectId) => state.schedules.filter((s) => s.project_id === projectId)[0],
      schedulesForProject: (projectId) =>
        canAccessProject(state, currentUser.id, projectId)
          ? state.schedules.filter((s) => s.project_id === projectId)
          : [],
      plansForProject: (projectId) =>
        canAccessProject(state, currentUser.id, projectId) ? state.plans.filter((p) => p.project_id === projectId) : [],
      membersForProject: (projectId) =>
        canAccessProject(state, currentUser.id, projectId) ? state.members.filter((m) => m.project_id === projectId) : [],
      activitiesForSchedule: (scheduleId) =>
        state.activities.filter((a) => {
          const sch = state.schedules.find((s) => s.id === scheduleId);
          if (!sch || !canAccessProject(state, currentUser.id, sch.project_id)) return false;
          return a.schedule_id === scheduleId && !a.deleted_at;
        }),
      versionsForSchedule: (scheduleId) => versionsForScheduleOp(state, scheduleId),
      scheduleVersionPicture: (versionId) => scheduleVersionPictureOp(state, versionId),
    }),
    [state, currentUser, setCurrentUserId, markProjectOpened, run, ready],
  );

  return <PlatformContext.Provider value={value}>{ready ? children : <div className="flex h-screen items-center justify-center text-sm text-ink-secondary">Loading workspace…</div>}</PlatformContext.Provider>;
}

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error("usePlatform must be used within PlatformProvider");
  return ctx;
}
