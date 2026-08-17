import type { PlatformState, User } from "../types/domain";

export function emptyPlatformState(currentUserId: string, users: User[] = []): PlatformState {
  return {
    users,
    currentUserId,
    projects: [],
    schedules: [],
    activities: [],
    dependencies: [],
    comments: [],
    history: [],
    plans: [],
    members: [],
    membershipHistory: [],
    scheduleVersions: [],
    activityVersions: [],
    dependencyVersions: [],
    recentlyOpenedProjectIds: [],

    templates: [],
    templateSchedules: [],
    templateActivities: [],
    templateDependencies: [],
  };
}