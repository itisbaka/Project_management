import { describe, expect, it } from "vitest";
import { createInitialState } from "../data/seed";
import { ActivityStatus, ProjectRole, MemberStatus, PlanStatus } from "../types/domain";
import { ACCESS_DENIED, accessibleProjects, can, canAccessProject } from "../permissions/permissions";
import {
  activitiesForSchedule,
  addProjectMember,
  changeMemberRole,
  createActivity,
  createPlan,
  membersForProject,
  plansForProject,
  removeProjectMember,
  setCurrentUser,
  updateActivity,
  updatePlan,
} from "./engine";

function asUser(userId: string) {
  const r = setCurrentUser(createInitialState(), userId);
  if (!r.ok) throw new Error("switch failed");
  return r.state;
}

describe("project membership access", () => {
  it("user can see assigned projects only", () => {
    const mehta = asUser("user_mehta");
    const ids = accessibleProjects(mehta, "user_mehta").map((p) => p.id);
    expect(ids.sort()).toEqual(["proj_1", "proj_2"]);
    expect(canAccessProject(mehta, "user_mehta", "proj_1")).toBe(true);
    expect(canAccessProject(mehta, "user_mehta", "proj_3")).toBe(false);
  });

  it("user cannot see an unassigned project", () => {
    const kumar = asUser("user_kumar");
    expect(accessibleProjects(kumar, "user_kumar").map((p) => p.id)).toEqual(["proj_3"]);
    expect(canAccessProject(kumar, "user_kumar", "proj_1")).toBe(false);
  });

  it("domain layer denies unassigned project even if schedule id is known", () => {
    const kumar = asUser("user_kumar");
    expect(activitiesForSchedule(kumar, "sch_1")).toEqual([]);
    expect(plansForProject(kumar, "proj_1")).toEqual([]);
    expect(membersForProject(kumar, "proj_1")).toEqual([]);
    const act = kumar.activities.find((a) => a.schedule_id === "sch_1")!;
    const upd = updateActivity(kumar, act.id, { name: "Leak" });
    expect(upd.ok).toBe(false);
    if (!upd.ok) expect(upd.error).toBe(ACCESS_DENIED);
  });

  it("user can access schedules and plans only within assigned projects", () => {
    const mehta = asUser("user_mehta");
    expect(activitiesForSchedule(mehta, "sch_1").length).toBeGreaterThan(0);
    expect(plansForProject(mehta, "proj_1").length).toBeGreaterThan(0);
    expect(activitiesForSchedule(mehta, "sch_3")).toEqual([]);
    expect(plansForProject(mehta, "proj_3")).toEqual([]);
  });

  it("user can access members only within assigned projects", () => {
    const mehta = asUser("user_mehta");
    expect(membersForProject(mehta, "proj_1").length).toBeGreaterThan(0);
    expect(membersForProject(mehta, "proj_3")).toEqual([]);
  });

  it("project manager can manage members; site engineer cannot", () => {
    const mehta = asUser("user_mehta");
    const added = addProjectMember(mehta, {
      project_id: "proj_1",
      user_id: "user_kumar",
      role: ProjectRole.VIEWER,
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.state.membershipHistory.some((h) => h.action === "member.added")).toBe(true);

    const nair = setCurrentUser(createInitialState(), "user_nair");
    expect(nair.ok).toBe(true);
    if (!nair.ok) return;
    expect(can(nair.state, "user_nair", "member.manage", "proj_1")).toBe(false);
    const denied = addProjectMember(nair.state, {
      project_id: "proj_1",
      user_id: "user_kumar",
      role: ProjectRole.VIEWER,
    });
    expect(denied.ok).toBe(false);
  });

  it("viewer cannot edit or delete activities", () => {
    const kumar = asUser("user_kumar");
    const act = kumar.activities.find((a) => a.schedule_id === "sch_3" && !a.deleted_at && a.code === "01.04")!;
    expect(can(kumar, "user_kumar", "activity.edit", "proj_3")).toBe(false);
    expect(can(kumar, "user_kumar", "activity.delete", "proj_3")).toBe(false);
    expect(updateActivity(kumar, act.id, { name: "Nope" }).ok).toBe(false);
  });

  it("a user can have different roles in different projects", () => {
    const mehta = asUser("user_mehta");
    expect(can(mehta, "user_mehta", "activity.delete", "proj_1")).toBe(true);
    expect(can(mehta, "user_mehta", "activity.delete", "proj_2")).toBe(false);
    expect(can(mehta, "user_mehta", "activity.update_progress", "proj_2")).toBe(true);
  });

  it("removing membership immediately removes project access", () => {
    const mehta = asUser("user_mehta");
    const nairMem = mehta.members.find((m) => m.project_id === "proj_1" && m.user_id === "user_nair")!;
    const removed = removeProjectMember(mehta, nairMem.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.state.membershipHistory.some((h) => h.action === "member.removed")).toBe(true);
    const nair = setCurrentUser(removed.state, "user_nair");
    expect(nair.ok).toBe(true);
    if (!nair.ok) return;
    expect(canAccessProject(nair.state, "user_nair", "proj_1")).toBe(false);
    expect(accessibleProjects(nair.state, "user_nair").map((p) => p.id)).not.toContain("proj_1");
    expect(activitiesForSchedule(nair.state, "sch_1")).toEqual([]);
  });

  it("project switcher source is accessibleProjects only", () => {
    const kumar = asUser("user_kumar");
    expect(accessibleProjects(kumar, "user_kumar").every((p) => p.id === "proj_3")).toBe(true);
  });

  it("membership role change is audited", () => {
    const mehta = asUser("user_mehta");
    const nairMem = mehta.members.find((m) => m.project_id === "proj_1" && m.user_id === "user_nair")!;
    const r = changeMemberRole(mehta, nairMem.id, ProjectRole.VIEWER);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const hist = r.state.membershipHistory.find((h) => h.action === "member.role_changed");
    expect(hist?.old_role).toBe(ProjectRole.SITE_ENGINEER);
    expect(hist?.new_role).toBe(ProjectRole.VIEWER);
    expect(hist?.project_id).toBe("proj_1");
  });

  it("search/filter helpers do not leak other projects' activities", () => {
    const mehta = asUser("user_mehta");
    const tower = activitiesForSchedule(mehta, "sch_1");
    expect(tower.some((a) => a.name.includes("Joinery"))).toBe(false);
    expect(tower.some((a) => a.schedule_id !== "sch_1")).toBe(false);
    const kumar = asUser("user_kumar");
    expect(createActivity(kumar, {
      schedule_id: "sch_1",
      parent_id: null,
      name: "Should not create",
      start_date: "2026-09-01",
      finish_date: "2026-09-02",
      percent_complete: 0,
      status: ActivityStatus.NOT_STARTED,
      is_milestone: false,
    }).ok).toBe(false);
    expect(createPlan(kumar, {
      project_id: "proj_1",
      schedule_id: "sch_1",
      name: "Should not create",
      description: "",
      status: PlanStatus.DRAFT,
    }).ok).toBe(false);
  });

  it("project manager can create, edit, and archive a plan", () => {
    const mehta = asUser("user_mehta");
    const created = createPlan(mehta, {
      project_id: "proj_1",
      schedule_id: "sch_1",
      name: "Tower method statement",
      description: "Documentation-level plan",
      status: PlanStatus.DRAFT,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.data.name).toBe("Tower method statement");
    expect(created.data.schedule_id).toBe("sch_1");
    const edited = updatePlan(created.state, created.data.id, {
      name: "Tower method statement v2",
      status: PlanStatus.ACTIVE,
    });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.data.name).toBe("Tower method statement v2");
    expect(edited.data.status).toBe(PlanStatus.ACTIVE);
    const archived = updatePlan(edited.state, created.data.id, { status: PlanStatus.ARCHIVED });
    expect(archived.ok).toBe(true);
    if (!archived.ok) return;
    expect(archived.data.status).toBe(PlanStatus.ARCHIVED);
    expect(plansForProject(archived.state, "proj_1").some((p) => p.id === created.data.id)).toBe(false);
  });

  it("site engineer and viewer cannot create, edit, or archive plans", () => {
    const nair = asUser("user_nair");
    expect(can(nair, "user_nair", "plan.create", "proj_1")).toBe(false);
    expect(
      createPlan(nair, {
        project_id: "proj_1",
        schedule_id: "sch_1",
        name: "SE plan",
        description: "",
        status: PlanStatus.DRAFT,
      }).ok,
    ).toBe(false);
    const existing = nair.plans.find((p) => p.project_id === "proj_1")!;
    expect(updatePlan(nair, existing.id, { name: "Hacked" }).ok).toBe(false);
    expect(updatePlan(nair, existing.id, { status: PlanStatus.ARCHIVED }).ok).toBe(false);

    const kumarHill = asUser("user_kumar");
    expect(
      createPlan(kumarHill, {
        project_id: "proj_3",
        schedule_id: "sch_3",
        name: "Viewer plan",
        description: "",
        status: PlanStatus.DRAFT,
      }).ok,
    ).toBe(false);
  });

  it("removed membership records are retained", () => {
    const mehta = asUser("user_mehta");
    const nairMem = mehta.members.find((m) => m.project_id === "proj_1" && m.user_id === "user_nair")!;
    const removed = removeProjectMember(mehta, nairMem.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    const row = removed.state.members.find((m) => m.id === nairMem.id);
    expect(row?.status).toBe(MemberStatus.REMOVED);
  });
});
