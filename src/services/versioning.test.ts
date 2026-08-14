import { describe, expect, it } from "vitest";
import { createInitialState } from "../data/seed";
import { ActivityStatus, DependencyType } from "../types/domain";
import {
  captureScheduleVersion,
  partitionScheduleVersions,
  scheduleCommittedAuditValue,
  scheduleCommittedHistory,
} from "./scheduleSnapshot";
import {
  addComment,
  addDependency,
  commitSchedule,
  isScheduleDirty,
  scheduleVersionPicture,
  setCurrentUser,
  updateActivity,
  versionsForSchedule,
} from "./engine";
import { can } from "../permissions/permissions";

describe("schedule version foundation (Step 3)", () => {
  it("seeds one current ScheduleVersion per schedule", () => {
    const state = createInitialState();
    expect(state.schedules.every((s) => s.current_version_id)).toBe(true);
    for (const sch of state.schedules) {
      const current = state.scheduleVersions.filter((v) => v.schedule_id === sch.id && v.is_current);
      expect(current).toHaveLength(1);
      expect(current[0].id).toBe(sch.current_version_id);
      expect(current[0].version_label).toBe(sch.version);
      expect(current[0].data_date).toBe(sch.data_date);
      expect(current[0].created_by).toBe(sch.created_by);
    }
  });

  it("ActivityVersion snapshots live activity fields without replacing live rows", () => {
    const state = createInitialState();
    const live = state.activities.filter((a) => a.schedule_id === "sch_1");
    const versionId = state.schedules.find((s) => s.id === "sch_1")!.current_version_id!;
    const snaps = state.activityVersions.filter((v) => v.schedule_version_id === versionId);
    expect(snaps).toHaveLength(live.length);
    const act = live.find((a) => a.code === "03.01")!;
    const snap = snaps.find((v) => v.activity_id === act.id)!;
    expect(snap.name).toBe(act.name);
    expect(snap.parent_id).toBe(act.parent_id);
    expect(snap.start_date).toBe(act.start_date);
    expect(snap.finish_date).toBe(act.finish_date);
    expect(snap.planned_start).toBe(act.planned_start);
    expect(snap.planned_finish).toBe(act.planned_finish);
    expect(snap.actual_start).toBeNull();
    expect(snap.percent_complete).toBe(act.percent_complete);
    expect(snap.status).toBe(ActivityStatus.ON_TRACK);
    expect(snap.is_milestone).toBe(act.is_milestone);
    expect(snap.is_critical).toBe(act.is_critical);
    expect(snap.deleted_at).toBeNull();
    expect(state.activities.some((a) => a.id === act.id && !a.deleted_at)).toBe(true);
  });

  it("DependencyVersion uses predecessor, successor, type, and lag_days", () => {
    const state = createInitialState();
    const versionId = state.schedules.find((s) => s.id === "sch_1")!.current_version_id!;
    const live = state.dependencies.filter((d) => {
      const pred = state.activities.find((a) => a.id === d.predecessor_activity_id);
      return pred?.schedule_id === "sch_1";
    });
    const snaps = state.dependencyVersions.filter((v) => v.schedule_version_id === versionId);
    expect(snaps.length).toBe(live.length);
    expect(snaps.every((s) => s.type === DependencyType.FS)).toBe(true);
    expect(snaps.every((s) => s.lag_days === 0)).toBe(true);
    expect(snaps.every((s) => s.predecessor_activity_id && s.successor_activity_id)).toBe(true);
  });

  it("C6: schedule.committed is a schedule-level audit row, not a snapshot dump", () => {
    const state = createInitialState();
    const commits = state.history.filter((h) => h.action === "schedule.committed");
    expect(commits).toHaveLength(state.schedules.length);
    for (const h of commits) {
      expect(h.activity_id).toBeNull();
      expect(h.field_name).toBe("schedule_version_id");
      expect(h.user_id).toBeTruthy();
      expect(h.created_at).toBeTruthy();
      const version = state.scheduleVersions.find((v) => v.schedule_id === h.schedule_id && v.is_current)!;
      expect(h.new_value).toBe(scheduleCommittedAuditValue(version));
      expect(h.new_value?.startsWith(version.id)).toBe(true);
      expect(h.new_value).not.toContain("[");
      expect(h.new_value).not.toContain("{");
    }
  });

  it("C6 helper writes activity_id null and version identity only", () => {
    const state = createInitialState();
    const version = state.scheduleVersions.find((v) => v.schedule_id === "sch_1")!;
    const row = scheduleCommittedHistory(state, version);
    expect(row.activity_id).toBeNull();
    expect(row.action).toBe("schedule.committed");
    expect(row.new_value).toBe(`${version.id}|${version.version_label}`);
  });

  it("activity edits do not create a new ScheduleVersion", () => {
    const state = createInitialState();
    const before = state.scheduleVersions.length;
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.scheduleVersions).toHaveLength(before);
    expect(r.state.history.some((h) => h.action === "activity.edited" && h.activity_id === act.id)).toBe(true);
    expect(r.state.history.filter((h) => h.action === "schedule.committed")).toHaveLength(
      state.history.filter((h) => h.action === "schedule.committed").length,
    );
  });

  it("captureScheduleVersion copies planned/actual and deleted_at from live activities", () => {
    const state = createInitialState();
    const cap = captureScheduleVersion(state, "sch_1", {
      id: "sver_test",
      version_number: 2,
      version_label: "v-test",
      created_by: "user_mehta",
      created_at: "2026-08-13T00:00:00.000Z",
      notes: null,
      is_current: false,
    });
    expect(cap.version.is_current).toBe(false);
    expect(cap.activityVersions).toHaveLength(state.activities.filter((a) => a.schedule_id === "sch_1").length);
    expect(cap.activityVersions.every((v) => v.schedule_version_id === "sver_test")).toBe(true);
  });
});

describe("commitSchedule versioning (Step 4)", () => {
  it("creates exactly one new current version and increments number/label", () => {
    const state = createInitialState();
    const before = state.scheduleVersions.filter((v) => v.schedule_id === "sch_1");
    expect(before.filter((v) => v.is_current)).toHaveLength(1);
    const prev = before.find((v) => v.is_current)!;
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const r = commitSchedule(edited.state, "sch_1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const versions = r.state.scheduleVersions.filter((v) => v.schedule_id === "sch_1");
    expect(versions).toHaveLength(before.length + 1);
    expect(versions.filter((v) => v.is_current)).toHaveLength(1);
    const current = versions.find((v) => v.is_current)!;
    expect(current.id).not.toBe(prev.id);
    expect(current.version_number).toBe(prev.version_number + 1);
    expect(current.version_label).toBe("v3.3");
    expect(versions.find((v) => v.id === prev.id)?.is_current).toBe(false);
    const sch = r.state.schedules.find((s) => s.id === "sch_1")!;
    expect(sch.current_version_id).toBe(current.id);
    expect(sch.version).toBe("v3.3");
  });

  it("snapshots activity and dependency state at commit time", () => {
    const state = createInitialState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const r = commitSchedule(edited.state, "sch_1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const currentId = r.state.schedules.find((s) => s.id === "sch_1")!.current_version_id!;
    const snap = r.state.activityVersions.find((v) => v.schedule_version_id === currentId && v.activity_id === act.id)!;
    expect(snap.name).toBe("Column Rebar GF");
    const liveDeps = r.state.dependencies.filter((d) => {
      const pred = r.state.activities.find((a) => a.id === d.predecessor_activity_id);
      return pred?.schedule_id === "sch_1";
    });
    const depSnaps = r.state.dependencyVersions.filter((v) => v.schedule_version_id === currentId);
    expect(depSnaps).toHaveLength(liveDeps.length);
  });

  it("later live activity and dependency edits do not mutate historical versions", () => {
    const state = createInitialState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Committed Name" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const committed = commitSchedule(edited.state, "sch_1");
    expect(committed.ok).toBe(true);
    if (!committed.ok) return;
    const currentId = committed.state.schedules.find((s) => s.id === "sch_1")!.current_version_id!;
    const successor = committed.state.activities.find((x) => x.code === "04.01")!;
    const pred = committed.state.activities.find((x) => x.code === "03.05")!;
    const renamed = updateActivity(committed.state, act.id, { name: "Working Name" });
    expect(renamed.ok).toBe(true);
    if (!renamed.ok) return;
    const withDep = addDependency(renamed.state, successor.id, pred.id, { type: DependencyType.SS, lag_days: 2 });
    expect(withDep.ok).toBe(true);
    if (!withDep.ok) return;
    const histAct = withDep.state.activityVersions.find((v) => v.schedule_version_id === currentId && v.activity_id === act.id)!;
    expect(histAct.name).toBe("Committed Name");
    expect(withDep.state.activities.find((a) => a.id === act.id)!.name).toBe("Working Name");
    expect(withDep.state.dependencyVersions.filter((v) => v.schedule_version_id === currentId).every((d) => d.type === DependencyType.FS)).toBe(true);
    expect(withDep.state.dependencies.some((d) => d.type === DependencyType.SS && !d.deleted_at)).toBe(true);
  });

  it("writes exactly one schedule.committed audit row identifying the version", () => {
    const state = createInitialState();
    const seedCommits = state.history.filter((h) => h.action === "schedule.committed" && h.schedule_id === "sch_1").length;
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const r = commitSchedule(edited.state, "sch_1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const commits = r.state.history.filter((h) => h.action === "schedule.committed" && h.schedule_id === "sch_1");
    expect(commits).toHaveLength(seedCommits + 1);
    const latest = commits[commits.length - 1];
    expect(latest.activity_id).toBeNull();
    const current = r.state.scheduleVersions.find((v) => v.schedule_id === "sch_1" && v.is_current)!;
    expect(latest.new_value).toBe(scheduleCommittedAuditValue(current));
    expect(latest.new_value).not.toContain("{");
  });

  it("dependency edits do not create a version until commit", () => {
    const state = createInitialState();
    const before = state.scheduleVersions.length;
    const successor = state.activities.find((x) => x.code === "04.01")!;
    const pred = state.activities.find((x) => x.code === "03.05")!;
    const added = addDependency(state, successor.id, pred.id, { type: DependencyType.FS, lag_days: 2 });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.state.scheduleVersions).toHaveLength(before);
  });

  it("failed commit does not leave a partial version", () => {
    const state = createInitialState();
    const beforeVersions = state.scheduleVersions.length;
    const beforeHistory = state.history.filter((h) => h.action === "schedule.committed").length;
    const bad = {
      ...state,
      activities: state.activities.map((a) => (a.code === "03.01" ? { ...a, percent_complete: 101 } : a)),
    };
    const r = commitSchedule(bad, "sch_1");
    expect(r.ok).toBe(false);
    expect(state.scheduleVersions).toHaveLength(beforeVersions);
    expect(state.history.filter((h) => h.action === "schedule.committed")).toHaveLength(beforeHistory);
    expect(state.schedules.find((s) => s.id === "sch_1")!.current_version_id).toBe(
      state.scheduleVersions.find((v) => v.schedule_id === "sch_1" && v.is_current)!.id,
    );
  });
});

describe("version history listing and access", () => {
  it("shows a single seeded version as current with no previous", () => {
    const state = createInitialState();
    const { current, previous } = partitionScheduleVersions(state.scheduleVersions, "sch_1");
    expect(current?.is_current).toBe(true);
    expect(previous).toHaveLength(0);
  });

  it("lists previous versions after a commit without mutating live activities when reading a picture", () => {
    const state = createInitialState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const liveName = act.name;
    const edited = updateActivity(state, act.id, { name: "After commit name" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const committed = commitSchedule(edited.state, "sch_1");
    expect(committed.ok).toBe(true);
    if (!committed.ok) return;
    const { current, previous } = partitionScheduleVersions(committed.state.scheduleVersions, "sch_1");
    expect(previous).toHaveLength(1);
    expect(current?.version_label).toBe("v3.3");
    const oldPicture = scheduleVersionPicture(committed.state, previous[0].id);
    expect(oldPicture?.activities.find((a) => a.activity_id === act.id)?.name).toBe(liveName);
    expect(committed.state.activities.find((a) => a.id === act.id)?.name).toBe("After commit name");
  });

  it("does not expose versions or pictures for a project the user cannot access", () => {
    const kumar = setCurrentUser(createInitialState(), "user_kumar");
    expect(kumar.ok).toBe(true);
    if (!kumar.ok) return;
    expect(versionsForSchedule(kumar.state, "sch_1")).toEqual([]);
    const towerVersion = kumar.state.scheduleVersions.find((v) => v.schedule_id === "sch_1")!;
    expect(scheduleVersionPicture(kumar.state, towerVersion.id)).toBeNull();
    expect(versionsForSchedule(kumar.state, "sch_3").length).toBeGreaterThan(0);
  });
});

describe("dirty state and clean commit", () => {
  it("clean schedule does not create a new version", () => {
    const state = createInitialState();
    expect(isScheduleDirty(state, "sch_1")).toBe(false);
    const versionCount = state.scheduleVersions.filter((v) => v.schedule_id === "sch_1").length;
    const commitCount = state.history.filter((h) => h.action === "schedule.committed" && h.schedule_id === "sch_1").length;
    const currentId = state.schedules.find((s) => s.id === "sch_1")!.current_version_id;
    const r = commitSchedule(state, "sch_1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.scheduleVersions.filter((v) => v.schedule_id === "sch_1")).toHaveLength(versionCount);
    expect(r.state.history.filter((h) => h.action === "schedule.committed" && h.schedule_id === "sch_1")).toHaveLength(
      commitCount,
    );
    expect(r.state.schedules.find((s) => s.id === "sch_1")!.current_version_id).toBe(currentId);
    expect(isScheduleDirty(r.state, "sch_1")).toBe(false);
  });

  it("activity edit marks the schedule dirty", () => {
    const state = createInitialState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(isScheduleDirty(edited.state, "sch_1")).toBe(true);
  });

  it("dependency edit marks the schedule dirty", () => {
    const state = createInitialState();
    const successor = state.activities.find((x) => x.code === "04.01")!;
    const pred = state.activities.find((x) => x.code === "03.05")!;
    const added = addDependency(state, successor.id, pred.id, { type: DependencyType.FS, lag_days: 1 });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(isScheduleDirty(added.state, "sch_1")).toBe(true);
  });

  it("comment only does not mark the schedule dirty and is not in ActivityVersion", () => {
    const state = createInitialState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const beforeComments = state.comments.filter((c) => c.activity_id === act.id).length;
    const currentId = state.schedules.find((s) => s.id === "sch_1")!.current_version_id!;
    const r = addComment(state, act.id, "Field note only");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(isScheduleDirty(r.state, "sch_1")).toBe(false);
    expect(r.state.comments.filter((c) => c.activity_id === act.id && c.body === "Field note only")).toHaveLength(1);
    expect(r.state.comments.filter((c) => c.activity_id === act.id).length).toBe(beforeComments + 1);
    const picture = scheduleVersionPicture(r.state, currentId);
    expect(picture).not.toBeNull();
    expect(picture!.activities.every((a) => !("body" in a) && !("author_name" in a))).toBe(true);
    expect(JSON.stringify(picture!.activities)).not.toContain("Field note only");
    const committed = commitSchedule(r.state, "sch_1");
    expect(committed.ok).toBe(true);
    if (!committed.ok) return;
    expect(committed.state.scheduleVersions.filter((v) => v.schedule_id === "sch_1")).toHaveLength(
      state.scheduleVersions.filter((v) => v.schedule_id === "sch_1").length,
    );
    expect(committed.state.comments.some((c) => c.activity_id === act.id && c.body === "Field note only")).toBe(true);
  });

  it("dirty schedule creates exactly one new version", () => {
    const state = createInitialState();
    const before = state.scheduleVersions.filter((v) => v.schedule_id === "sch_1").length;
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const r = commitSchedule(edited.state, "sch_1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.scheduleVersions.filter((v) => v.schedule_id === "sch_1")).toHaveLength(before + 1);
    expect(isScheduleDirty(r.state, "sch_1")).toBe(false);
  });

  it("repeated clean commit does not create additional versions", () => {
    const state = createInitialState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const first = commitSchedule(edited.state, "sch_1");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const afterDirty = first.state.scheduleVersions.filter((v) => v.schedule_id === "sch_1").length;
    const second = commitSchedule(first.state, "sch_1");
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const third = commitSchedule(second.state, "sch_1");
    expect(third.ok).toBe(true);
    if (!third.ok) return;
    expect(third.state.scheduleVersions.filter((v) => v.schedule_id === "sch_1")).toHaveLength(afterDirty);
    expect(isScheduleDirty(third.state, "sch_1")).toBe(false);
  });
});

describe("version identity invariant", () => {
  function assertCurrentIdentity(state: ReturnType<typeof createInitialState>, scheduleId: string) {
    const sch = state.schedules.find((s) => s.id === scheduleId)!;
    const currentRows = state.scheduleVersions.filter((v) => v.schedule_id === scheduleId && v.is_current);
    expect(currentRows).toHaveLength(1);
    expect(sch.current_version_id).toBe(currentRows[0].id);
    expect(sch.version).toBe(currentRows[0].version_label);
  }

  it("seed and post-commit: current_version_id matches the unique is_current row and version label", () => {
    const state = createInitialState();
    for (const sch of state.schedules) assertCurrentIdentity(state, sch.id);
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const r = commitSchedule(edited.state, "sch_1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const sch of r.state.schedules) assertCurrentIdentity(r.state, sch.id);
  });
});

describe("commitSchedule permission (existing matrix — no new permission)", () => {
  it("project manager can commit a dirty schedule", () => {
    const state = createInitialState();
    expect(can(state, "user_mehta", "activity.edit", "proj_1")).toBe(true);
    const act = state.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(commitSchedule(edited.state, "sch_1").ok).toBe(true);
  });

  it("site engineer can commit via activity.update_progress (current demo behavior)", () => {
    const switched = setCurrentUser(createInitialState(), "user_nair");
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    expect(can(switched.state, "user_nair", "activity.edit", "proj_1")).toBe(false);
    expect(can(switched.state, "user_nair", "activity.update_progress", "proj_1")).toBe(true);
    const act = switched.state.activities.find((a) => a.code === "03.01")!;
    const progressed = updateActivity(switched.state, act.id, {
      percent_complete: 41,
      status: ActivityStatus.ON_TRACK,
    });
    expect(progressed.ok).toBe(true);
    if (!progressed.ok) return;
    expect(isScheduleDirty(progressed.state, "sch_1")).toBe(true);
    const r = commitSchedule(progressed.state, "sch_1");
    expect(r.ok).toBe(true);
  });

  it("viewer cannot commit", () => {
    const kumar = setCurrentUser(createInitialState(), "user_kumar");
    expect(kumar.ok).toBe(true);
    if (!kumar.ok) return;
    expect(can(kumar.state, "user_kumar", "activity.edit", "proj_3")).toBe(false);
    expect(can(kumar.state, "user_kumar", "activity.update_progress", "proj_3")).toBe(false);
    const r = commitSchedule(kumar.state, "sch_3");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("You do not have permission to update the schedule.");
  });

  it("commit does not bypass project membership", () => {
    const kumar = setCurrentUser(createInitialState(), "user_kumar");
    expect(kumar.ok).toBe(true);
    if (!kumar.ok) return;
    const r = commitSchedule(kumar.state, "sch_1");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("You do not have access to this project.");
  });
});
