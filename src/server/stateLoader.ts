import { MemberStatus, type PlatformState } from "../types/domain";
import { emptyPlatformState } from "../app/emptyState";
import { prisma } from "./db";
import {
  toActivity,
  toActivityVersion,
  toComment,
  toDependency,
  toDependencyVersion,
  toHistory,
  toMember,
  toMembershipHistory,
  toPlan,
  toProject,
  toSchedule,
  toScheduleVersion,
  toUser,
} from "./mappers";

export async function loadAllUsers() {
  const rows = await prisma.user.findMany({ orderBy: { id: "asc" } });
  return rows.map(toUser);
}

export async function loadAccessibleProjectIds(userId: string): Promise<string[]> {
  const rows = await prisma.projectMember.findMany({
    where: { userId, status: MemberStatus.ACTIVE },
    select: { projectId: true },
  });
  return rows.map((r) => r.projectId);
}

export async function loadProjectState(projectId: string, userId: string): Promise<PlatformState> {
  const users = await loadAllUsers();
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) return emptyPlatformState(userId, users);

  const [members, membershipHistory, schedules, plans] = await Promise.all([
    prisma.projectMember.findMany({ where: { projectId } }),
    prisma.membershipHistory.findMany({ where: { projectId } }),
    prisma.schedule.findMany({ where: { projectId } }),
    prisma.plan.findMany({ where: { projectId } }),
  ]);
  const scheduleIds = schedules.map((s) => s.id);

  const activities = scheduleIds.length
    ? await prisma.activity.findMany({ where: { scheduleId: { in: scheduleIds } } })
    : [];
  const activityIds = activities.map((a) => a.id);

  const [dependencies, comments, history, scheduleVersions] = await Promise.all([
    activityIds.length
      ? prisma.activityDependency.findMany({
        where: {
          OR: [{ predecessorActivityId: { in: activityIds } }, { successorActivityId: { in: activityIds } }],
        },
      })
      : [],
    activityIds.length ? prisma.activityComment.findMany({ where: { activityId: { in: activityIds } } }) : [],
    prisma.activityHistory.findMany({ where: { projectId } }),
    scheduleIds.length ? prisma.scheduleVersion.findMany({ where: { scheduleId: { in: scheduleIds } } }) : [],
  ]);

  const versionIds = scheduleVersions.map((v) => v.id);
  const [activityVersions, dependencyVersions] = await Promise.all([
    versionIds.length ? prisma.activityVersion.findMany({ where: { scheduleVersionId: { in: versionIds } } }) : [],
    versionIds.length ? prisma.dependencyVersion.findMany({ where: { scheduleVersionId: { in: versionIds } } }) : [],
  ]);

  return {
    users,
    currentUserId: userId,
    projects: [toProject(project)],
    schedules: schedules.map(toSchedule),
    activities: activities.map(toActivity),
    dependencies: dependencies.map(toDependency),
    comments: comments.map(toComment),
    history: history.map(toHistory),
    plans: plans.map(toPlan),
    members: members.map(toMember),
    membershipHistory: membershipHistory.map(toMembershipHistory),
    scheduleVersions: scheduleVersions.map(toScheduleVersion),
    activityVersions: activityVersions.map(toActivityVersion),
    dependencyVersions: dependencyVersions.map(toDependencyVersion),
    recentlyOpenedProjectIds: [],
  };
}

export async function loadUserWorkspace(userId: string): Promise<PlatformState> {
  const users = await loadAllUsers();
  const projectIds = await loadAccessibleProjectIds(userId);
  const base = emptyPlatformState(userId, users);
  const templates = await prisma.projectTemplate.findMany({
    orderBy: {
      updatedAt: "desc",
    },
    include: {
      schedule: {
        include: {
          activities: true,
          dependencies: true,
        },
      },
    },
  });
  const templateState = {
    templates,
    templateSchedules: templates
      .map((template) => template.schedule)
      .filter((schedule): schedule is NonNullable<typeof schedule> => Boolean(schedule)),

    templateActivities: templates.flatMap((template) =>
      (template.schedule?.activities ?? []).map((activity) => ({
        id: activity.id,
        schedule_id: activity.scheduleId,
        parent_id: activity.parentId,
        code: activity.code,
        name: activity.name,
        duration_days: activity.durationDays,
        is_milestone: activity.isMilestone,
        is_critical: activity.isCritical,
        sort_order: activity.sortOrder,
      })),
    ),

    templateDependencies: templates.flatMap((template) =>
      template.schedule?.dependencies ?? [],
    ),
  };
  if (projectIds.length === 0) {
    return {
      ...base,
      ...templateState,
    };
  }

  const slices = await Promise.all(projectIds.map((id) => loadProjectState(id, userId)));
  return slices.reduce(
    (acc, slice) => ({
      ...acc,
      users,
      currentUserId: userId,
      projects: [...acc.projects, ...slice.projects],
      schedules: [...acc.schedules, ...slice.schedules],
      activities: [...acc.activities, ...slice.activities],
      dependencies: [...acc.dependencies, ...slice.dependencies],
      comments: [...acc.comments, ...slice.comments],
      history: [...acc.history, ...slice.history],
      plans: [...acc.plans, ...slice.plans],
      members: [...acc.members, ...slice.members],
      membershipHistory: [...acc.membershipHistory, ...slice.membershipHistory],
      scheduleVersions: [...acc.scheduleVersions, ...slice.scheduleVersions],
      activityVersions: [...acc.activityVersions, ...slice.activityVersions],
      dependencyVersions: [...acc.dependencyVersions, ...slice.dependencyVersions],
      recentlyOpenedProjectIds: [],
      templates: templateState.templates,
      templateSchedules: templateState.templateSchedules,
      templateActivities: templateState.templateActivities,
      templateDependencies: templateState.templateDependencies,
    }),
    base,
  );
}
