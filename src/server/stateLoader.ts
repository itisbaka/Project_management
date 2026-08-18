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
  const rows = await prisma.user.findMany({
    orderBy: {
      id: "asc",
    },
  });

  return rows.map(toUser);
}

export async function loadAccessibleProjectIds(
  userId: string,
): Promise<string[]> {
  const rows = await prisma.projectMember.findMany({
    where: {
      userId,
      status: MemberStatus.ACTIVE,
    },
    select: {
      projectId: true,
    },
  });

  return rows.map((r) => r.projectId);
}

/**
 * Load all project-template data in the same shape expected by PlatformState.
 *
 * Important:
 * Prisma uses camelCase field names.
 * The frontend/domain types also use camelCase for template entities.
 *
 * Keeping this mapping in one place prevents snake_case/camelCase
 * mismatches from breaking template CRUD and refresh behaviour.
 */
async function loadTemplateState() {
  const templates = await prisma.projectTemplate.findMany({
    orderBy: {
      updatedAt: "desc",
    },
    include: {
      schedule: {
        include: {
          activities: {
            orderBy: [
              {
                sortOrder: "asc",
              },
              {
                code: "asc",
              },
            ],
          },
          dependencies: true,
        },
      },
    },
  });

  const templateSchedules = templates
    .map((template) => template.schedule)
    .filter(
      (
        schedule,
      ): schedule is NonNullable<typeof schedule> =>
        Boolean(schedule),
    )
    .map((schedule) => ({
      id: schedule.id,
      templateId: schedule.templateId,
      name: schedule.name,
    }));

  const templateActivities = templates.flatMap((template) =>
    (template.schedule?.activities ?? []).map((activity) => ({
      id: activity.id,
      scheduleId: activity.scheduleId,
      parentId: activity.parentId,
      code: activity.code,
      name: activity.name,
      durationDays: activity.durationDays,
      isMilestone: activity.isMilestone,
      isCritical: activity.isCritical,
      sortOrder: activity.sortOrder,
    })),
  );

  const templateDependencies = templates.flatMap((template) =>
    (template.schedule?.dependencies ?? []).map((dependency) => ({
      id: dependency.id,
      scheduleId: dependency.scheduleId,
      predecessorActivityId: dependency.predecessorActivityId,
      successorActivityId: dependency.successorActivityId,
      type: dependency.type,
      lagDays: dependency.lagDays,
    })),
  );

  const normalizedTemplates = templates.map((template) => ({
    id: template.id,
    name: template.name,
    description: template.description,
    category: template.category,
    status: template.status as "Active" | "Archived",
    createdBy: template.createdBy,
    createdAt: template.createdAt.toISOString(),
    updatedAt: template.updatedAt.toISOString(),
  }));

  return {
    templates: normalizedTemplates,
    templateSchedules,
    templateActivities,
    templateDependencies,
  };
}

export async function loadProjectState(
  projectId: string,
  userId: string,
): Promise<PlatformState> {
  const users = await loadAllUsers();

  const project = await prisma.project.findUnique({
    where: {
      id: projectId,
    },
  });

  if (!project) {
    return emptyPlatformState(userId, users);
  }

  const [
    members,
    membershipHistory,
    schedules,
    plans,
  ] = await Promise.all([
    prisma.projectMember.findMany({
      where: {
        projectId,
      },
    }),

    prisma.membershipHistory.findMany({
      where: {
        projectId,
      },
    }),

    prisma.schedule.findMany({
      where: {
        projectId,
      },
    }),

    prisma.plan.findMany({
      where: {
        projectId,
      },
    }),
  ]);

  const scheduleIds = schedules.map((s) => s.id);

  const activities = scheduleIds.length
    ? await prisma.activity.findMany({
        where: {
          scheduleId: {
            in: scheduleIds,
          },
        },
      })
    : [];

  const activityIds = activities.map((a) => a.id);

  const [
    dependencies,
    comments,
    history,
    scheduleVersions,
  ] = await Promise.all([
    activityIds.length
      ? prisma.activityDependency.findMany({
          where: {
            OR: [
              {
                predecessorActivityId: {
                  in: activityIds,
                },
              },
              {
                successorActivityId: {
                  in: activityIds,
                },
              },
            ],
          },
        })
      : [],

    activityIds.length
      ? prisma.activityComment.findMany({
          where: {
            activityId: {
              in: activityIds,
            },
          },
        })
      : [],

    prisma.activityHistory.findMany({
      where: {
        projectId,
      },
    }),

    scheduleIds.length
      ? prisma.scheduleVersion.findMany({
          where: {
            scheduleId: {
              in: scheduleIds,
            },
          },
        })
      : [],
  ]);

  const versionIds = scheduleVersions.map((v) => v.id);

  const [
    activityVersions,
    dependencyVersions,
  ] = await Promise.all([
    versionIds.length
      ? prisma.activityVersion.findMany({
          where: {
            scheduleVersionId: {
              in: versionIds,
            },
          },
        })
      : [],

    versionIds.length
      ? prisma.dependencyVersion.findMany({
          where: {
            scheduleVersionId: {
              in: versionIds,
            },
          },
        })
      : [],
  ]);

  return {
    users,
    currentUserId: userId,

    projects: [
      toProject(project),
    ],

    schedules: schedules.map(toSchedule),

    activities: activities.map(toActivity),

    dependencies: dependencies.map(toDependency),

    comments: comments.map(toComment),

    history: history.map(toHistory),

    plans: plans.map(toPlan),

    members: members.map(toMember),

    membershipHistory: membershipHistory.map(
      toMembershipHistory,
    ),

    scheduleVersions: scheduleVersions.map(
      toScheduleVersion,
    ),

    activityVersions: activityVersions.map(
      toActivityVersion,
    ),

    dependencyVersions: dependencyVersions.map(
      toDependencyVersion,
    ),

    recentlyOpenedProjectIds: [],

    // Templates are loaded separately by loadUserWorkspace().
    templates: [],
    templateSchedules: [],
    templateActivities: [],
    templateDependencies: [],
  };
}

export async function loadUserWorkspace(
  userId: string,
): Promise<PlatformState> {
  const users = await loadAllUsers();

  const projectIds = await loadAccessibleProjectIds(userId);

  const base = emptyPlatformState(
    userId,
    users,
  );

  /**
   * Load templates from the database every time the workspace
   * is refreshed.
   *
   * This is important after:
   *   create activity
   *   update activity
   *   delete activity
   *
   * because PlatformProvider.refreshes the workspace after
   * successful API mutations.
   */
  const templateState = await loadTemplateState();

  if (projectIds.length === 0) {
    return {
      ...base,
      ...templateState,
    };
  }

  const slices = await Promise.all(
    projectIds.map((id) =>
      loadProjectState(id, userId),
    ),
  );

  const projectState = slices.reduce<PlatformState>(
    (acc, slice) => ({
      ...acc,

      users,
      currentUserId: userId,

      projects: [
        ...acc.projects,
        ...slice.projects,
      ],

      schedules: [
        ...acc.schedules,
        ...slice.schedules,
      ],

      activities: [
        ...acc.activities,
        ...slice.activities,
      ],

      dependencies: [
        ...acc.dependencies,
        ...slice.dependencies,
      ],

      comments: [
        ...acc.comments,
        ...slice.comments,
      ],

      history: [
        ...acc.history,
        ...slice.history,
      ],

      plans: [
        ...acc.plans,
        ...slice.plans,
      ],

      members: [
        ...acc.members,
        ...slice.members,
      ],

      membershipHistory: [
        ...acc.membershipHistory,
        ...slice.membershipHistory,
      ],

      scheduleVersions: [
        ...acc.scheduleVersions,
        ...slice.scheduleVersions,
      ],

      activityVersions: [
        ...acc.activityVersions,
        ...slice.activityVersions,
      ],

      dependencyVersions: [
        ...acc.dependencyVersions,
        ...slice.dependencyVersions,
      ],

      recentlyOpenedProjectIds: [],
    }),
    base,
  );

  return {
    ...projectState,
    ...templateState,
  };
}