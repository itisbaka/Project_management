import type { Prisma } from "@prisma/client";
import type { Activity, PlatformState } from "../types/domain";
import { prisma } from "./db";

function at(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

function req(value: string): Date {
  return new Date(value);
}

function sortActivities(activities: Activity[]): Activity[] {
  const byId = new Map(activities.map((a) => [a.id, a]));
  const out: Activity[] = [];
  const seen = new Set<string>();
  const visit = (a: Activity) => {
    if (seen.has(a.id)) return;
    if (a.parent_id) {
      const parent = byId.get(a.parent_id);
      if (parent) visit(parent);
    }
    seen.add(a.id);
    out.push(a);
  };
  for (const a of activities) visit(a);
  return out;
}

async function persistSlice(tx: Prisma.TransactionClient, next: PlatformState): Promise<void> {
  for (const p of next.projects) {
    await tx.project.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        name: p.name,
        createdBy: p.created_by,
        startDate: p.start_date,
        finishDate: p.finish_date,
        createdAt: req(p.created_at),
        updatedAt: req(p.updated_at),
      },
      update: {
        name: p.name,
        startDate: p.start_date,
        finishDate: p.finish_date,
        updatedAt: req(p.updated_at),
      },
    });
  }

  for (const m of next.members) {
    await tx.projectMember.upsert({
      where: { id: m.id },
      create: {
        id: m.id,
        projectId: m.project_id,
        userId: m.user_id,
        role: m.role,
        status: m.status,
        joinedAt: req(m.joined_at),
        invitedBy: m.invited_by,
        createdAt: req(m.created_at),
        updatedAt: req(m.updated_at),
      },
      update: {
        role: m.role,
        status: m.status,
        invitedBy: m.invited_by,
        updatedAt: req(m.updated_at),
        joinedAt: req(m.joined_at),
      },
    });
  }

  for (const h of next.membershipHistory) {
    await tx.membershipHistory.upsert({
      where: { id: h.id },
      create: {
        id: h.id,
        projectId: h.project_id,
        memberUserId: h.member_user_id,
        performedByUserId: h.performed_by_user_id,
        performedByName: h.performed_by_name,
        action: h.action,
        oldRole: h.old_role,
        newRole: h.new_role,
        reason: h.reason,
        createdAt: req(h.created_at),
      },
      update: {
        action: h.action,
        oldRole: h.old_role,
        newRole: h.new_role,
        reason: h.reason,
      },
    });
  }

  for (const s of next.schedules) {
    await tx.schedule.upsert({
      where: { id: s.id },
      create: {
        id: s.id,
        projectId: s.project_id,
        name: s.name,
        dataDate: s.data_date,
        version: s.version,
        createdBy: s.created_by,
        createdAt: req(s.created_at),
        updatedAt: req(s.updated_at),
        lastCommittedAt: req(s.last_committed_at),
        currentVersionId: null,
      },
      update: {
        name: s.name,
        dataDate: s.data_date,
        version: s.version,
        updatedAt: req(s.updated_at),
        lastCommittedAt: req(s.last_committed_at),
      },
    });
  }

  for (const p of next.plans) {
    await tx.plan.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        projectId: p.project_id,
        scheduleId: p.schedule_id,
        name: p.name,
        description: p.description,
        status: p.status,
        createdBy: p.created_by,
        createdAt: req(p.created_at),
        updatedAt: req(p.updated_at),
      },
      update: {
        scheduleId: p.schedule_id,
        name: p.name,
        description: p.description,
        status: p.status,
        updatedAt: req(p.updated_at),
      },
    });
  }

  for (const a of sortActivities(next.activities)) {
    await tx.activity.upsert({
      where: { id: a.id },
      create: {
        id: a.id,
        scheduleId: a.schedule_id,
        parentId: a.parent_id,
        code: a.code,
        name: a.name,
        startDate: a.start_date,
        finishDate: a.finish_date,
        plannedStart: a.planned_start,
        plannedFinish: a.planned_finish,
        actualStart: a.actual_start,
        actualFinish: a.actual_finish,
        percentComplete: a.percent_complete,
        status: a.status,
        isMilestone: a.is_milestone,
        isCritical: a.is_critical,
        createdAt: req(a.created_at),
        updatedAt: req(a.updated_at),
        createdBy: a.created_by,
        updatedBy: a.updated_by,
        deletedAt: at(a.deleted_at),
        deletedBy: a.deleted_by,
        deletionReason: a.deletion_reason,
      },
      update: {
        parentId: a.parent_id,
        code: a.code,
        name: a.name,
        startDate: a.start_date,
        finishDate: a.finish_date,
        plannedStart: a.planned_start,
        plannedFinish: a.planned_finish,
        actualStart: a.actual_start,
        actualFinish: a.actual_finish,
        percentComplete: a.percent_complete,
        status: a.status,
        isMilestone: a.is_milestone,
        isCritical: a.is_critical,
        updatedAt: req(a.updated_at),
        updatedBy: a.updated_by,
        deletedAt: at(a.deleted_at),
        deletedBy: a.deleted_by,
        deletionReason: a.deletion_reason,
      },
    });
  }

  for (const d of next.dependencies) {
    await tx.activityDependency.upsert({
      where: { id: d.id },
      create: {
        id: d.id,
        predecessorActivityId: d.predecessor_activity_id,
        successorActivityId: d.successor_activity_id,
        type: d.type,
        lagDays: d.lag_days,
        deletedAt: at(d.deleted_at),
        deletedBy: d.deleted_by,
      },
      update: {
        type: d.type,
        lagDays: d.lag_days,
        deletedAt: at(d.deleted_at),
        deletedBy: d.deleted_by,
      },
    });
  }

  for (const c of next.comments) {
    await tx.activityComment.upsert({
      where: { id: c.id },
      create: {
        id: c.id,
        activityId: c.activity_id,
        userId: c.user_id,
        authorName: c.author_name,
        body: c.body,
        createdAt: req(c.created_at),
      },
      update: { body: c.body, authorName: c.author_name },
    });
  }

  for (const h of next.history) {
    await tx.activityHistory.upsert({
      where: { id: h.id },
      create: {
        id: h.id,
        activityId: h.activity_id,
        projectId: h.project_id,
        scheduleId: h.schedule_id,
        userId: h.user_id,
        userName: h.user_name,
        action: h.action,
        fieldName: h.field_name,
        oldValue: h.old_value,
        newValue: h.new_value,
        reason: h.reason,
        createdAt: req(h.created_at),
      },
      update: {
        action: h.action,
        fieldName: h.field_name,
        oldValue: h.old_value,
        newValue: h.new_value,
        reason: h.reason,
      },
    });
  }

  for (const v of next.scheduleVersions) {
    await tx.scheduleVersion.upsert({
      where: { id: v.id },
      create: {
        id: v.id,
        scheduleId: v.schedule_id,
        versionNumber: v.version_number,
        versionLabel: v.version_label,
        createdBy: v.created_by,
        createdAt: req(v.created_at),
        dataDate: v.data_date,
        notes: v.notes,
        isCurrent: v.is_current,
      },
      update: {
        versionLabel: v.version_label,
        isCurrent: v.is_current,
        notes: v.notes,
        dataDate: v.data_date,
      },
    });
  }

  for (const v of next.activityVersions) {
    await tx.activityVersion.upsert({
      where: { id: v.id },
      create: {
        id: v.id,
        scheduleVersionId: v.schedule_version_id,
        activityId: v.activity_id,
        code: v.code,
        name: v.name,
        parentId: v.parent_id,
        startDate: v.start_date,
        finishDate: v.finish_date,
        plannedStart: v.planned_start,
        plannedFinish: v.planned_finish,
        actualStart: v.actual_start,
        actualFinish: v.actual_finish,
        percentComplete: v.percent_complete,
        status: v.status,
        isMilestone: v.is_milestone,
        isCritical: v.is_critical,
        deletedAt: at(v.deleted_at),
      },
      update: {
        code: v.code,
        name: v.name,
        parentId: v.parent_id,
        startDate: v.start_date,
        finishDate: v.finish_date,
        plannedStart: v.planned_start,
        plannedFinish: v.planned_finish,
        actualStart: v.actual_start,
        actualFinish: v.actual_finish,
        percentComplete: v.percent_complete,
        status: v.status,
        isMilestone: v.is_milestone,
        isCritical: v.is_critical,
        deletedAt: at(v.deleted_at),
      },
    });
  }

  for (const v of next.dependencyVersions) {
    await tx.dependencyVersion.upsert({
      where: { id: v.id },
      create: {
        id: v.id,
        scheduleVersionId: v.schedule_version_id,
        dependencyId: v.dependency_id,
        predecessorActivityId: v.predecessor_activity_id,
        successorActivityId: v.successor_activity_id,
        type: v.type,
        lagDays: v.lag_days,
        deletedAt: at(v.deleted_at),
      },
      update: {
        type: v.type,
        lagDays: v.lag_days,
        deletedAt: at(v.deleted_at),
      },
    });
  }

  for (const s of next.schedules) {
    await tx.schedule.update({
      where: { id: s.id },
      data: { currentVersionId: s.current_version_id },
    });
  }
}

export async function persistEngineState(next: PlatformState): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await persistSlice(tx, next);
  });
}
