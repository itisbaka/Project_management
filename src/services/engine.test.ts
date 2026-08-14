import { describe, expect, it } from "vitest";
import { createInitialState } from "../data/seed";
import { ActivityStatus, DependencyType } from "../types/domain";
import {
  addComment,
  addDependency,
  activitiesForSchedule,
  commitSchedule,
  createActivity,
  deleteActivity,
  isScheduleDirty,
  projectIsolationOk,
  removeDependency,
  restoreActivity,
  setCurrentUser,
  updateActivity,
} from "./engine";
import { computeRollups } from "../features/schedule/utils/rollups";
import { getChildren } from "../features/schedule/utils/hierarchy";
import { can } from "../permissions/permissions";
import { validateActivityFields } from "../features/schedule/utils/validation";
import { derivedDuration, formatLagDays } from "../features/schedule/utils/dates";

function pmState() {
  return createInitialState();
}

describe("activity CRUD", () => {
  it("creates a root activity", () => {
    const r = createActivity(pmState(), {
      schedule_id: "sch_1",
      parent_id: null,
      name: "Roof",
      start_date: "2026-09-01",
      finish_date: "2026-09-10",
      percent_complete: 0,
      status: ActivityStatus.NOT_STARTED,
      is_milestone: false,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.parent_id).toBeNull();
    expect(r.state.history.some((h) => h.action === "activity.created")).toBe(true);
  });

  it("creates a sub-activity under a selected parent", () => {
    const state = pmState();
    const parent = state.activities.find((a) => a.code === "04" && a.schedule_id === "sch_1")!;
    const r = createActivity(state, {
      schedule_id: "sch_1",
      parent_id: parent.id,
      name: "Second Floor Blockwork",
      start_date: "2026-09-16",
      finish_date: "2026-09-30",
      percent_complete: 0,
      status: ActivityStatus.NOT_STARTED,
      is_milestone: false,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.parent_id).toBe(parent.id);
    expect(r.data.code.startsWith("04.")).toBe(true);
  });

  it("creates a sibling (same parent)", () => {
    const state = pmState();
    const child = state.activities.find((a) => a.code === "04.01")!;
    const r = createActivity(state, {
      schedule_id: "sch_1",
      parent_id: child.parent_id,
      name: "Sibling masonry",
      start_date: "2026-08-11",
      finish_date: "2026-08-20",
      percent_complete: 0,
      status: ActivityStatus.NOT_STARTED,
      is_milestone: false,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.parent_id).toBe(child.parent_id);
  });

  it("edits an activity name", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { name: "Column Rebar GF" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.name).toBe("Column Rebar GF");
    expect(r.state.history.some((h) => h.action === "activity.edited")).toBe(true);
  });

  it("rejects finish before start", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { finish_date: "2026-07-01" });
    expect(r.ok).toBe(false);
  });

  it("keeps milestone start === finish", () => {
    const state = pmState();
    const ms = state.activities.find((a) => a.is_milestone && a.schedule_id === "sch_1")!;
    const r = updateActivity(state, ms.id, { start_date: "2026-07-01" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.start_date).toBe(r.data.finish_date);
  });

  it("blocks delete when children exist", () => {
    const state = pmState();
    const parent = state.activities.find((a) => a.code === "02" && a.schedule_id === "sch_1")!;
    const r = deleteActivity(state, parent.id, "test");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/sub-activities/);
  });

  it("soft-deletes a leaf and deactivates dependencies", () => {
    const state = pmState();
    const leaf = state.activities.find((a) => a.code === "04.02")!;
    const r = deleteActivity(state, leaf.id, "Duplicate activity");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.deleted_at).toBeTruthy();
    expect(r.data.deletion_reason).toBe("Duplicate activity");
    expect(activitiesForSchedule(r.state, "sch_1").some((a) => a.id === leaf.id)).toBe(false);
    expect(r.state.history.some((h) => h.action === "activity.deleted")).toBe(true);
    const activeDeps = r.state.dependencies.filter(
      (d) => !d.deleted_at && (d.predecessor_activity_id === leaf.id || d.successor_activity_id === leaf.id),
    );
    expect(activeDeps.length).toBe(0);
    expect(r.state.comments.filter((c) => c.activity_id === leaf.id).length).toBe(
      state.comments.filter((c) => c.activity_id === leaf.id).length,
    );
  });
});

describe("progress and rollup", () => {
  it("stores a valid progress update and history", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { percent_complete: 55, status: ActivityStatus.ON_TRACK });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.percent_complete).toBe(55);
    expect(r.state.history.some((h) => h.action === "progress.changed")).toBe(true);
  });

  it("rejects 100% + Not Started", () => {
    expect(
      validateActivityFields({
        name: "x",
        start_date: "2026-01-01",
        finish_date: "2026-01-02",
        percent_complete: 100,
        status: ActivityStatus.NOT_STARTED,
        is_milestone: false,
      }),
    ).toMatch(/100%/);
  });

  it("does not double-count grandchildren in parent percent", () => {
    const state = pmState();
    const acts = activitiesForSchedule(state, "sch_1");
    const rollups = computeRollups(acts);
    const footing = acts.find((a) => a.code === "02.04")!;
    const kids = getChildren(acts, footing.id);
    expect(kids.length).toBe(2);
    const r = rollups[footing.id];
    const durs = kids.map((k) => rollups[k.id].duration).filter((d) => d > 0);
    const expected = Math.round(
      kids.reduce((s, k) => s + rollups[k.id].percent * Math.max(0, rollups[k.id].duration), 0) /
        durs.reduce((s, d) => s + d, 0),
    );
    expect(r.percent).toBe(expected);
    expect(r.isLeaf).toBe(false);
  });
});

describe("dependencies", () => {
  it("adds and removes a predecessor", () => {
    const state = pmState();
    const a = state.activities.find((x) => x.code === "04.01")!;
    const b = state.activities.find((x) => x.code === "03.05")!;
    const added = addDependency(state, a.id, b.id);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.data.type).toBe(DependencyType.FS);
    expect(added.data.lag_days).toBe(0);
    const removed = removeDependency(added.state, a.id, b.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.data.deleted_at).toBeTruthy();
    expect(removed.state.dependencies.some((d) => d.id === removed.data.id && d.deleted_at)).toBe(true);
  });

  it("stores FS, SS, FF, and SF without moving activity dates", () => {
    const state = pmState();
    const successor = state.activities.find((x) => x.code === "04.01")!;
    const start = successor.start_date;
    const finish = successor.finish_date;
    const cases = [
      { pred: "03.05", type: DependencyType.FS },
      { pred: "03.01", type: DependencyType.SS },
      { pred: "03.02", type: DependencyType.FF },
      { pred: "03.03", type: DependencyType.SF },
    ] as const;
    let next = state;
    for (const c of cases) {
      const pred = next.activities.find((x) => x.code === c.pred)!;
      const r = addDependency(next, successor.id, pred.id, { type: c.type, lag_days: 0 });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.data.type).toBe(c.type);
      next = r.state;
    }
    const after = next.activities.find((x) => x.id === successor.id)!;
    expect(after.start_date).toBe(start);
    expect(after.finish_date).toBe(finish);
  });

  it("stores positive and negative integer lag without moving dates", () => {
    const state = pmState();
    const successor = state.activities.find((x) => x.code === "04.01")!;
    const predA = state.activities.find((x) => x.code === "03.05")!;
    const predB = state.activities.find((x) => x.code === "03.01")!;
    const plus = addDependency(state, successor.id, predA.id, { type: DependencyType.FS, lag_days: 2 });
    expect(plus.ok).toBe(true);
    if (!plus.ok) return;
    expect(plus.data.lag_days).toBe(2);
    const lead = addDependency(plus.state, successor.id, predB.id, { type: DependencyType.FS, lag_days: -3 });
    expect(lead.ok).toBe(true);
    if (!lead.ok) return;
    expect(lead.data.lag_days).toBe(-3);
    const after = lead.state.activities.find((x) => x.id === successor.id)!;
    expect(after.start_date).toBe(successor.start_date);
  });

  it("rejects a non-integer lag", () => {
    const state = pmState();
    const successor = state.activities.find((x) => x.code === "04.01")!;
    const pred = state.activities.find((x) => x.code === "03.05")!;
    const r = addDependency(state, successor.id, pred.id, { lag_days: 1.5 });
    expect(r.ok).toBe(false);
  });

  it("rejects a second active relationship for the same A→B pair", () => {
    const state = pmState();
    const successor = state.activities.find((x) => x.code === "04.01")!;
    const pred = state.activities.find((x) => x.code === "03.05")!;
    const first = addDependency(state, successor.id, pred.id, { type: DependencyType.FS, lag_days: 0 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = addDependency(first.state, successor.id, pred.id, { type: DependencyType.SS, lag_days: 2 });
    expect(second.ok).toBe(false);
  });

  it("prevents circular dependencies", () => {
    const state = pmState();
    const pour = state.activities.find((a) => a.code === "02.04.02")!;
    const rebar = state.activities.find((a) => a.code === "02.04.01")!;
    const r = addDependency(state, rebar.id, pour.id);
    expect(r.ok).toBe(false);
  });
});

describe("comments, history, isolation, permissions", () => {
  it("adds a comment with history", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = addComment(state, act.id, "Site access confirmed");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.comments.some((c) => c.body === "Site access confirmed")).toBe(true);
    expect(r.state.history.some((h) => h.action === "comment.added")).toBe(true);
  });

  it("keeps project activity isolation", () => {
    const state = pmState();
    const p1 = activitiesForSchedule(state, "sch_1");
    const p2 = activitiesForSchedule(state, "sch_2");
    const p1Ids = new Set(p1.map((a) => a.id));
    expect(p2.some((a) => p1Ids.has(a.id))).toBe(false);
    expect(p1.some((a) => a.name.includes("Joinery"))).toBe(false);
    expect(p2.some((a) => a.name.includes("Piling"))).toBe(true);
    expect(projectIsolationOk(state, "proj_1", p1[0].id)).toBe(true);
    expect(projectIsolationOk(state, "proj_2", p1[0].id)).toBe(false);
  });

  it("seeds created history for every activity and comment-added for seed comments", () => {
    const state = pmState();
    const created = state.history.filter((h) => h.action === "activity.created");
    expect(created.length).toBe(state.activities.length);
    expect(created.every((h) => h.project_id && h.schedule_id && h.user_id && h.created_at)).toBe(true);
    const commentHist = state.history.filter((h) => h.action === "comment.added");
    expect(commentHist.length).toBe(state.comments.length);
  });

  it("rejects converting a group activity into a milestone", () => {
    const state = pmState();
    const group = state.activities.find((a) => a.code === "02" && a.schedule_id === "sch_1")!;
    const r = updateActivity(state, group.id, { is_milestone: true });
    expect(r.ok).toBe(false);
  });

  it("rejects a sub-activity under a milestone", () => {
    const state = pmState();
    const ms = state.activities.find((a) => a.code === "01.03" && a.schedule_id === "sch_1")!;
    const r = createActivity(state, {
      schedule_id: "sch_1",
      parent_id: ms.id,
      name: "Invalid child",
      start_date: "2026-06-21",
      finish_date: "2026-06-22",
      percent_complete: 0,
      status: ActivityStatus.NOT_STARTED,
      is_milestone: false,
    });
    expect(r.ok).toBe(false);
  });

  it("rejects a hierarchy cycle when re-parenting", () => {
    const state = pmState();
    const parent = state.activities.find((a) => a.code === "02" && a.schedule_id === "sch_1")!;
    const child = state.activities.find((a) => a.code === "02.01")!;
    const r = updateActivity(state, parent.id, { parent_id: child.id });
    expect(r.ok).toBe(false);
  });

  it("restores a soft-deleted activity without recreating dependencies", () => {
    const state = pmState();
    const leaf = state.activities.find((a) => a.code === "04.02")!;
    const depsBefore = state.dependencies.filter(
      (d) => !d.deleted_at && (d.predecessor_activity_id === leaf.id || d.successor_activity_id === leaf.id),
    ).length;
    expect(depsBefore).toBeGreaterThan(0);
    const del = deleteActivity(state, leaf.id, "Duplicate activity");
    expect(del.ok).toBe(true);
    if (!del.ok) return;
    const restored = restoreActivity(del.state, leaf.id);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.data.deleted_at).toBeNull();
    expect(restored.state.history.some((h) => h.action === "activity.restored")).toBe(true);
    const activeDeps = restored.state.dependencies.filter(
      (d) => !d.deleted_at && (d.predecessor_activity_id === leaf.id || d.successor_activity_id === leaf.id),
    );
    expect(activeDeps.length).toBe(0);
  });

  it("restricts viewer from restoring", () => {
    const pm = pmState();
    const leaf = pm.activities.find((a) => a.code === "04.02")!;
    const del = deleteActivity(pm, leaf.id, "Duplicate activity");
    expect(del.ok).toBe(true);
    if (!del.ok) return;
    const switched = setCurrentUser(del.state, "user_nair");
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    expect(restoreActivity(switched.state, leaf.id).ok).toBe(false);
  });

  it("restricts site engineer from structure edits and delete on assigned project", () => {
    const switched = setCurrentUser(pmState(), "user_nair");
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    expect(can(switched.state, "user_nair", "activity.edit", "proj_1")).toBe(false);
    expect(can(switched.state, "user_nair", "activity.delete", "proj_1")).toBe(false);
    const act = switched.state.activities.find((a) => a.code === "03.01")!;
    expect(updateActivity(switched.state, act.id, { name: "Nope" }).ok).toBe(false);
    expect(deleteActivity(switched.state, act.id, "Nope").ok).toBe(false);
  });

  it("allows site engineer progress but not delete", () => {
    const switched = setCurrentUser(pmState(), "user_nair");
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    const act = switched.state.activities.find((a) => a.code === "03.01")!;
    expect(updateActivity(switched.state, act.id, { percent_complete: 45, status: ActivityStatus.ON_TRACK }).ok).toBe(true);
    expect(updateActivity(switched.state, act.id, { name: "Hack" }).ok).toBe(false);
    expect(deleteActivity(switched.state, act.id, "Nope").ok).toBe(false);
  });

  it("commitSchedule commits an in-memory snapshot and clears dirty state", () => {
    const before = pmState();
    expect(isScheduleDirty(before, "sch_1")).toBe(false);
    const act = before.activities.find((a) => a.code === "03.01")!;
    const edited = updateActivity(before, act.id, { name: "Column Rebar GF" });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(isScheduleDirty(edited.state, "sch_1")).toBe(true);
    const r = commitSchedule(edited.state, "sch_1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(isScheduleDirty(r.state, "sch_1")).toBe(false);
    const sch = r.state.schedules.find((s) => s.id === "sch_1")!;
    expect(sch.last_committed_at).toBe(sch.updated_at);
    expect(r.state.scheduleVersions.filter((v) => v.schedule_id === "sch_1" && v.is_current)).toHaveLength(1);
    expect(sch.current_version_id).toBe(
      r.state.scheduleVersions.find((v) => v.schedule_id === "sch_1" && v.is_current)!.id,
    );
  });
});

describe("planned and actual dates", () => {
  it("seeds planned dates from current dates and leaves actual empty", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    expect(act.planned_start).toBe(act.start_date);
    expect(act.planned_finish).toBe(act.finish_date);
    expect(act.actual_start).toBeNull();
    expect(act.actual_finish).toBeNull();
  });

  it("defaults planned dates on create and does not set actual dates", () => {
    const r = createActivity(pmState(), {
      schedule_id: "sch_1",
      parent_id: null,
      name: "Roof",
      start_date: "2026-09-01",
      finish_date: "2026-09-10",
      percent_complete: 0,
      status: ActivityStatus.NOT_STARTED,
      is_milestone: false,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.planned_start).toBe("2026-09-01");
    expect(r.data.planned_finish).toBe("2026-09-10");
    expect(r.data.actual_start).toBeNull();
    expect(r.data.actual_finish).toBeNull();
  });

  it("stores planned dates and writes dates.changed history", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { planned_start: "2026-05-01", planned_finish: "2026-06-15" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.planned_start).toBe("2026-05-01");
    expect(r.data.planned_finish).toBe("2026-06-15");
    expect(r.data.start_date).toBe(act.start_date);
    expect(r.data.finish_date).toBe(act.finish_date);
    expect(
      r.state.history.some(
        (h) => h.activity_id === act.id && h.action === "dates.changed" && h.field_name === "planned_start",
      ),
    ).toBe(true);
  });

  it("stores actual dates without changing current/forecast dates", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { actual_start: "2026-06-02", actual_finish: "2026-06-20" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.actual_start).toBe("2026-06-02");
    expect(r.data.start_date).toBe(act.start_date);
  });

  it("does not populate actual dates from percent complete", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { percent_complete: 100, status: ActivityStatus.COMPLETE });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.actual_start).toBeNull();
    expect(r.data.actual_finish).toBeNull();
  });

  it("keeps duration derived from current dates, not planned dates", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const before = derivedDuration(act.start_date, act.finish_date, act.is_milestone);
    const r = updateActivity(state, act.id, { planned_finish: "2027-12-31" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(derivedDuration(r.data.start_date, r.data.finish_date, r.data.is_milestone)).toBe(before);
  });

  it("rejects planned finish before planned start when both are set", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { planned_start: "2026-08-01", planned_finish: "2026-07-01" });
    expect(r.ok).toBe(false);
  });

  it("allows planned start without planned finish", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { planned_start: "2026-05-01", planned_finish: null });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.planned_finish).toBeNull();
  });

  it("allows actual start without actual finish", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { actual_start: "2026-06-02", actual_finish: null });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.actual_finish).toBeNull();
  });

  it("rejects actual finish before actual start when both are set", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const r = updateActivity(state, act.id, { actual_start: "2026-08-01", actual_finish: "2026-07-01" });
    expect(r.ok).toBe(false);
  });

  it("does not let a site engineer edit planned or actual dates", () => {
    const switched = setCurrentUser(pmState(), "user_nair");
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    const act = switched.state.activities.find((a) => a.code === "03.01")!;
    expect(can(switched.state, "user_nair", "activity.edit", "proj_1")).toBe(false);
    expect(updateActivity(switched.state, act.id, { planned_start: "2026-01-01" }).ok).toBe(false);
    expect(updateActivity(switched.state, act.id, { actual_start: "2026-01-01" }).ok).toBe(false);
  });

  it("does not change rollup duration when planned or actual dates change", () => {
    const state = pmState();
    const act = state.activities.find((a) => a.code === "03.01")!;
    const before = computeRollups(activitiesForSchedule(state, "sch_1"))[act.id].duration;
    const r = updateActivity(state, act.id, {
      planned_start: "2025-01-01",
      planned_finish: "2025-12-31",
      actual_start: "2026-01-01",
      actual_finish: "2026-12-31",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(computeRollups(activitiesForSchedule(r.state, "sch_1"))[act.id].duration).toBe(before);
  });

  it("formats lag and lead for display", () => {
    expect(formatLagDays(0)).toBe("0 days");
    expect(formatLagDays(2)).toBe("+2 days");
    expect(formatLagDays(-3)).toBe("-3 days (lead)");
  });
});
