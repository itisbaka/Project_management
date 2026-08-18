import {
  ActivityStatus,
  ProjectRole,
  DependencyType,
  MemberStatus,
  PlanStatus,
  type ActivityHistory,
  type PlatformState,
  type ProjectMember,
} from "../types/domain";
import { captureScheduleVersion, scheduleCommittedHistory } from "../services/scheduleSnapshot";

const T0 = "2026-08-11T09:40:00.000Z";

function mem(
  id: string,
  project_id: string,
  user_id: string,
  role: (typeof ProjectRole)[keyof typeof ProjectRole],
  joined_at: string,
  invited_by: string | null,
): ProjectMember {
  return {
    id,
    project_id,
    user_id,
    role,
    status: MemberStatus.ACTIVE,
    joined_at,
    invited_by,
    created_at: joined_at,
    updated_at: joined_at,
  };
}

const USER_NAMES: Record<string, string> = {
  user_mehta: "A. Mehta",
  user_kumar: "S. Kumar",
  user_nair: "P. Nair",
};

type Row = [
  code: string,
  name: string,
  parentCode: string | null,
  start: string,
  finish: string,
  pct: number,
  status: (typeof ActivityStatus)[keyof typeof ActivityStatus],
  milestone: boolean,
  critical: boolean,
  predCodes: string[],
  comments: { author: string; userId: string; date: string; text: string }[],
];

function expand(
  scheduleId: string,
  projectId: string,
  createdBy: string,
  rows: Row[],
): Pick<PlatformState, "activities" | "dependencies" | "comments" | "history"> {
  const idOf: Record<string, string> = {};
  rows.forEach((r) => {
    idOf[r[0]] = `act_${scheduleId}_${r[0].replace(/\./g, "_")}`;
  });

  const activities = rows.map((r) => ({
    id: idOf[r[0]],
    schedule_id: scheduleId,
    parent_id: r[2] ? idOf[r[2]] : null,
    code: r[0],
    name: r[1],
    start_date: r[3],
    finish_date: r[4],
    planned_start: r[3],
    planned_finish: r[4],
    actual_start: null,
    actual_finish: null,
    percent_complete: r[5],
    status: r[6],
    is_milestone: r[7],
    is_critical: r[8],
    created_at: T0,
    updated_at: T0,
    created_by: createdBy,
    updated_by: createdBy,
    deleted_at: null,
    deleted_by: null,
    deletion_reason: null,
  }));

  const dependencies = rows.flatMap((r) =>
    r[9].map((pred) => ({
      id: `dep_${idOf[r[0]]}_${idOf[pred]}`,
      predecessor_activity_id: idOf[pred],
      successor_activity_id: idOf[r[0]],
      type: DependencyType.FS,
      lag_days: 0,
      deleted_at: null,
      deleted_by: null,
    })),
  );

  const comments = rows.flatMap((r) =>
    r[10].map((c, i) => ({
      id: `cmt_${idOf[r[0]]}_${i}`,
      activity_id: idOf[r[0]],
      user_id: c.userId,
      author_name: c.author,
      body: c.text,
      created_at: c.date,
    })),
  );

  const history: ActivityHistory[] = [];
  activities.forEach((a) => {
    history.push({
      id: `hist_seed_created_${a.id}`,
      activity_id: a.id,
      project_id: projectId,
      schedule_id: scheduleId,
      user_id: createdBy,
      user_name: USER_NAMES[createdBy] ?? createdBy,
      action: "activity.created",
      field_name: null,
      old_value: null,
      new_value: a.name,
      reason: "Demo seed — activity created with the initial schedule",
      created_at: a.created_at,
    });
  });
  comments.forEach((c) => {
    history.push({
      id: `hist_seed_comment_${c.id}`,
      activity_id: c.activity_id,
      project_id: projectId,
      schedule_id: scheduleId,
      user_id: c.user_id,
      user_name: c.author_name,
      action: "comment.added",
      field_name: "comment",
      old_value: null,
      new_value: c.body,
      reason: "Demo seed — comment captured with the initial schedule",
      created_at: c.created_at,
    });
  });

  return { activities, dependencies, comments, history };
}

const tower: Row[] = [
  ["01", "Pre-Construction", null, "2026-06-01", "2026-06-20", 100, ActivityStatus.COMPLETE, false, false, [], []],
  ["01.01", "Site Preparation", "01", "2026-06-01", "2026-06-08", 100, ActivityStatus.COMPLETE, false, false, [], []],
  ["01.02", "Survey & Setting Out", "01", "2026-06-06", "2026-06-12", 100, ActivityStatus.COMPLETE, false, true, ["01.01"], []],
  ["01.03", "Statutory Approvals Received", "01", "2026-06-20", "2026-06-20", 100, ActivityStatus.COMPLETE, true, false, ["01.02"], []],
  ["02", "Foundation", null, "2026-06-13", "2026-07-25", 68, ActivityStatus.DELAYED, false, false, [], []],
  [
    "02.01",
    "Excavation",
    "02",
    "2026-06-13",
    "2026-06-24",
    100,
    ActivityStatus.DELAYED,
    false,
    true,
    ["01.02"],
    [
      {
        author: "S. Kumar",
        userId: "user_kumar",
        date: "2026-06-25T10:00:00.000Z",
        text: "Completed 2 days late due to rock strata at the north-east corner.",
      },
    ],
  ],
  ["02.02", "PCC", "02", "2026-06-25", "2026-06-30", 100, ActivityStatus.COMPLETE, false, false, ["02.01"], []],
  ["02.03", "Reinforcement (Footing)", "02", "2026-07-01", "2026-07-08", 100, ActivityStatus.COMPLETE, false, false, ["02.02"], []],
  ["02.04", "Footing Concrete", "02", "2026-07-01", "2026-07-15", 55, ActivityStatus.AT_RISK, false, false, [], []],
  ["02.04.01", "Reinforcement", "02.04", "2026-07-01", "2026-07-08", 100, ActivityStatus.COMPLETE, false, false, ["02.03"], []],
  [
    "02.04.02",
    "Concrete Pour",
    "02.04",
    "2026-07-09",
    "2026-07-15",
    10,
    ActivityStatus.AT_RISK,
    false,
    true,
    ["02.04.01"],
    [
      {
        author: "R. Fernandes",
        userId: "user_mehta",
        date: "2026-08-11T08:00:00.000Z",
        text: "Pour delayed — awaiting ready-mix supplier confirmation for Grade M30.",
      },
    ],
  ],
  ["02.05", "Backfilling", "02", "2026-07-16", "2026-07-22", 0, ActivityStatus.NOT_STARTED, false, false, ["02.04"], []],
  ["02.06", "Foundation Complete", "02", "2026-07-25", "2026-07-25", 0, ActivityStatus.NOT_STARTED, true, false, ["02.05"], []],
  ["03", "Structure", null, "2026-07-16", "2026-09-20", 12, ActivityStatus.ON_TRACK, false, false, [], []],
  ["03.01", "Column Reinforcement (GF)", "03", "2026-07-16", "2026-07-26", 40, ActivityStatus.ON_TRACK, false, false, [], []],
  ["03.02", "Column Concrete (GF)", "03", "2026-07-27", "2026-08-02", 0, ActivityStatus.NOT_STARTED, false, false, ["03.01"], []],
  ["03.03", "Beam Reinforcement (GF)", "03", "2026-08-03", "2026-08-10", 0, ActivityStatus.NOT_STARTED, false, false, ["03.02"], []],
  ["03.04", "Beam & Slab Concrete (GF)", "03", "2026-08-11", "2026-08-18", 0, ActivityStatus.NOT_STARTED, false, false, ["03.03"], []],
  ["03.05", "Structure Complete", "03", "2026-09-20", "2026-09-20", 0, ActivityStatus.NOT_STARTED, true, false, ["03.04"], []],
  ["04", "Masonry", null, "2026-08-11", "2026-09-15", 0, ActivityStatus.NOT_STARTED, false, false, [], []],
  ["04.01", "Ground Floor Blockwork", "04", "2026-08-11", "2026-08-25", 0, ActivityStatus.NOT_STARTED, false, false, ["03.04"], []],
  ["04.02", "First Floor Blockwork", "04", "2026-08-26", "2026-09-15", 0, ActivityStatus.NOT_STARTED, false, false, ["04.01"], []],
];

const riverside: Row[] = [
  ["01", "Enabling Works", null, "2026-05-15", "2026-06-10", 100, ActivityStatus.COMPLETE, false, false, [], []],
  ["01.01", "Site Clearance", "01", "2026-05-15", "2026-05-22", 100, ActivityStatus.COMPLETE, false, false, [], []],
  ["01.02", "Temporary Access Road", "01", "2026-05-23", "2026-06-10", 100, ActivityStatus.COMPLETE, false, false, ["01.01"], []],
  ["02", "Podium Structure", null, "2026-06-11", "2026-09-30", 35, ActivityStatus.ON_TRACK, false, false, [], []],
  ["02.01", "Piling", "02", "2026-06-11", "2026-07-05", 100, ActivityStatus.COMPLETE, false, true, ["01.02"], []],
  ["02.02", "Pile Caps", "02", "2026-07-06", "2026-07-25", 80, ActivityStatus.ON_TRACK, false, false, ["02.01"], []],
  ["02.03", "Podium Slab", "02", "2026-07-26", "2026-09-30", 0, ActivityStatus.NOT_STARTED, false, false, ["02.02"], []],
  ["02.04", "Podium Complete", "02", "2026-09-30", "2026-09-30", 0, ActivityStatus.NOT_STARTED, true, false, ["02.03"], []],
];

const hillview: Row[] = [
  ["01", "Interior Fit-out", null, "2026-04-01", "2026-08-30", 42, ActivityStatus.AT_RISK, false, false, [], []],
  ["01.01", "First-fix MEP", "01", "2026-04-01", "2026-05-15", 100, ActivityStatus.COMPLETE, false, false, [], []],
  ["01.02", "Drywall & Partitions", "01", "2026-05-16", "2026-06-20", 100, ActivityStatus.COMPLETE, false, false, ["01.01"], []],
  [
    "01.03",
    "Joinery Installation",
    "01",
    "2026-06-21",
    "2026-07-31",
    40,
    ActivityStatus.AT_RISK,
    false,
    true,
    ["01.02"],
    [
      {
        author: "S. Kumar",
        userId: "user_kumar",
        date: "2026-08-01T11:00:00.000Z",
        text: "Kitchen joinery delayed — factory batch 2 still in transit.",
      },
    ],
  ],
  ["01.04", "Painting & Finishes", "01", "2026-08-01", "2026-08-22", 0, ActivityStatus.NOT_STARTED, false, false, ["01.03"], []],
  ["01.05", "Handover", "01", "2026-08-30", "2026-08-30", 0, ActivityStatus.NOT_STARTED, true, false, ["01.04"], []],
];

export function createInitialState(): PlatformState {
  const t = expand("sch_1", "proj_1", "user_mehta", tower);
  const r = expand("sch_2", "proj_2", "user_nair", riverside);
  const h = expand("sch_3", "proj_3", "user_kumar", hillview);

  const base = {
    users: [
      { id: "user_mehta", name: "A. Mehta", email: "a.mehta@example.com" },
      { id: "user_nair", name: "P. Nair", email: "p.nair@example.com" },
      { id: "user_kumar", name: "S. Kumar", email: "s.kumar@example.com" },
    ],
    currentUserId: "user_mehta",
    projects: [
      {
        id: "proj_1",
        name: "Residential Tower Construction",
        created_by: "user_mehta",
        start_date: "2026-06-01",
        finish_date: "2026-09-20",
        created_at: T0,
        updated_at: "2026-08-11T09:40:00.000Z",
      },
      {
        id: "proj_2",
        name: "Riverside Commercial Complex",
        created_by: "user_nair",
        start_date: "2026-05-15",
        finish_date: "2027-02-10",
        created_at: "2026-05-01T10:00:00.000Z",
        updated_at: "2026-08-05T17:12:00.000Z",
      },
      {
        id: "proj_3",
        name: "Hillview Villas — Phase 2",
        created_by: "user_kumar",
        start_date: "2026-04-01",
        finish_date: "2026-08-30",
        created_at: "2026-03-20T10:00:00.000Z",
        updated_at: "2026-08-10T11:05:00.000Z",
      },
    ],
    schedules: [
      {
        id: "sch_1",
        project_id: "proj_1",
        name: "Main Construction Schedule",
        data_date: "2026-08-11",
        version: "v3.2",
        created_by: "user_mehta",
        created_at: T0,
        updated_at: "2026-08-11T09:40:00.000Z",
        last_committed_at: "2026-08-11T09:40:00.000Z",
        current_version_id: "sver_sch_1_1",
      },
      {
        id: "sch_2",
        project_id: "proj_2",
        name: "Schedule Tracking",
        data_date: "2026-07-25",
        version: "v1.4",
        created_by: "user_nair",
        created_at: "2026-05-01T10:00:00.000Z",
        updated_at: "2026-08-05T17:12:00.000Z",
        last_committed_at: "2026-08-05T17:12:00.000Z",
        current_version_id: "sver_sch_2_1",
      },
      {
        id: "sch_3",
        project_id: "proj_3",
        name: "Interior Fit-out Schedule",
        data_date: "2026-08-01",
        version: "v2.0",
        created_by: "user_kumar",
        created_at: "2026-03-20T10:00:00.000Z",
        updated_at: "2026-08-10T11:05:00.000Z",
        last_committed_at: "2026-08-10T11:05:00.000Z",
        current_version_id: "sver_sch_3_1",
      },
    ],
    activities: [...t.activities, ...r.activities, ...h.activities],
    dependencies: [...t.dependencies, ...r.dependencies, ...h.dependencies],
    comments: [...t.comments, ...r.comments, ...h.comments],
    history: [...t.history, ...r.history, ...h.history],
    plans: [
      {
        id: "plan_1",
        project_id: "proj_1",
        schedule_id: "sch_1",
        name: "Foundation Execution Plan",
        description: "Lookahead notes for foundation works. Not a schedule and not a calculation engine.",
        status: PlanStatus.DRAFT,
        created_by: "user_mehta",
        created_at: T0,
        updated_at: T0,
      },
      {
        id: "plan_2",
        project_id: "proj_1",
        schedule_id: "sch_1",
        name: "Temporary Works Plan",
        description: "Planning artifact for temporary access and scaffolding sequence.",
        status: PlanStatus.ACTIVE,
        created_by: "user_mehta",
        created_at: T0,
        updated_at: T0,
      },
      {
        id: "plan_3",
        project_id: "proj_2",
        schedule_id: "sch_2",
        name: "Podium Construction Plan",
        description: "Documentation-level plan for podium structure sequencing.",
        status: PlanStatus.ACTIVE,
        created_by: "user_nair",
        created_at: "2026-05-01T10:00:00.000Z",
        updated_at: "2026-08-05T17:12:00.000Z",
      },
      {
        id: "plan_4",
        project_id: "proj_3",
        schedule_id: "sch_3",
        name: "Interior Fit-out Plan",
        description: "Room-by-room fit-out planning notes for Phase 2 villas.",
        status: PlanStatus.DRAFT,
        created_by: "user_kumar",
        created_at: "2026-03-20T10:00:00.000Z",
        updated_at: "2026-08-10T11:05:00.000Z",
      },
    ],
    members: [
      mem("mem_1", "proj_1", "user_mehta", ProjectRole.PROJECT_MANAGER, T0, null),
      mem("mem_2", "proj_1", "user_nair", ProjectRole.SITE_ENGINEER, T0, "user_mehta"),
      mem("mem_3", "proj_2", "user_nair", ProjectRole.PROJECT_MANAGER, "2026-05-01T10:00:00.000Z", null),
      mem("mem_4", "proj_2", "user_mehta", ProjectRole.SITE_ENGINEER, "2026-05-01T10:00:00.000Z", "user_nair"),
      mem("mem_5", "proj_3", "user_kumar", ProjectRole.VIEWER, "2026-03-20T10:00:00.000Z", null),
    ],
    membershipHistory: [] as PlatformState["membershipHistory"],
    scheduleVersions: [] as PlatformState["scheduleVersions"],
    activityVersions: [] as PlatformState["activityVersions"],
    dependencyVersions: [] as PlatformState["dependencyVersions"],
    
    templates: [],
    templateSchedules: [],
    templateActivities: [],
    templateDependencies: [],

    recentlyOpenedProjectIds: [] as string[],
  };

  const captures = base.schedules.map((s) =>
    captureScheduleVersion(base, s.id, {
      id: `sver_${s.id}_1`,
      version_number: 1,
      version_label: s.version,
      created_by: s.created_by,
      created_at: s.last_committed_at,
      notes: "Demo seed — initial committed version",
      is_current: true,
    }),
  );
  const commitHistory = captures.map((c) => ({
    id: `hist_seed_commit_${c.version.schedule_id}`,
    ...scheduleCommittedHistory(base, c.version),
  }));
  const withVersions = {
    ...base,
    history: [...base.history, ...commitHistory],
    scheduleVersions: captures.map((c) => c.version),
    activityVersions: captures.flatMap((c) => c.activityVersions),
    dependencyVersions: captures.flatMap((c) => c.dependencyVersions),
  };

  return withVersions;
}

export function userName(state: PlatformState, userId: string): string {
  return state.users.find((u) => u.id === userId)?.name ?? userId;
}
