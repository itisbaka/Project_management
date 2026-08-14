import { PrismaClient } from "@prisma/client";
import { createInitialState } from "../src/data/seed";
import { hashPassword } from "../src/server/crypto";

const prisma = new PrismaClient();

function date(value: string): Date {
  return new Date(value);
}

// Development password for all seeded demo accounts
const DEMO_PASSWORD = "dev-demo-password-123";

export async function seedDatabase(client: PrismaClient = prisma) {
  const state = createInitialState();

  // Hash the demo password once
  const hashedPassword = await hashPassword(DEMO_PASSWORD);

  await client.$transaction(async (tx) => {
    await tx.schedule.updateMany({ data: { currentVersionId: null } });
    await tx.dependencyVersion.deleteMany();
    await tx.activityVersion.deleteMany();
    await tx.scheduleVersion.deleteMany();
    await tx.activityHistory.deleteMany();
    await tx.activityComment.deleteMany();
    await tx.activityDependency.deleteMany();
    await tx.activity.deleteMany();
    await tx.plan.deleteMany();
    await tx.schedule.deleteMany();
    await tx.membershipHistory.deleteMany();
    await tx.projectMember.deleteMany();
    await tx.project.deleteMany();
    await tx.user.deleteMany();

    await tx.user.createMany({
      data: state.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        passwordHash: hashedPassword,
      })),
    });

    await tx.project.createMany({
      data: state.projects.map((p) => ({
        id: p.id,
        name: p.name,
        createdBy: p.created_by,
        startDate: p.start_date,
        finishDate: p.finish_date,
        createdAt: date(p.created_at),
        updatedAt: date(p.updated_at),
      })),
    });

    await tx.projectMember.createMany({
      data: state.members.map((m) => ({
        id: m.id,
        projectId: m.project_id,
        userId: m.user_id,
        role: m.role,
        status: m.status,
        joinedAt: date(m.joined_at),
        invitedBy: m.invited_by,
        createdAt: date(m.created_at),
        updatedAt: date(m.updated_at),
      })),
    });

    await tx.membershipHistory.createMany({
      data: state.membershipHistory.map((m) => ({
        id: m.id,
        projectId: m.project_id,
        memberUserId: m.member_user_id,
        performedByUserId: m.performed_by_user_id,
        performedByName: m.performed_by_name,
        action: m.action,
        oldRole: m.old_role,
        newRole: m.new_role,
        reason: m.reason,
        createdAt: date(m.created_at),
      })),
    });

    await tx.schedule.createMany({
      data: state.schedules.map((s) => ({
        id: s.id,
        projectId: s.project_id,
        name: s.name,
        dataDate: s.data_date,
        version: s.version,
        createdBy: s.created_by,
        createdAt: date(s.created_at),
        updatedAt: date(s.updated_at),
        lastCommittedAt: date(s.last_committed_at),
        currentVersionId: null,
      })),
    });

    await tx.plan.createMany({
      data: state.plans.map((p) => ({
        id: p.id,
        projectId: p.project_id,
        scheduleId: p.schedule_id,
        name: p.name,
        description: p.description,
        status: p.status,
        createdBy: p.created_by,
        createdAt: date(p.created_at),
        updatedAt: date(p.updated_at),
      })),
    });

    await tx.activity.createMany({
      data: state.activities.map((a) => ({
        id: a.id,
        scheduleId: a.schedule_id,
        parentId: null,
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
        createdAt: date(a.created_at),
        updatedAt: date(a.updated_at),
        createdBy: a.created_by,
        updatedBy: a.updated_by,
        deletedAt: a.deleted_at ? date(a.deleted_at) : null,
        deletedBy: a.deleted_by,
        deletionReason: a.deletion_reason,
      })),
    });

    for (const a of state.activities) {
      if (!a.parent_id) continue;
      await tx.activity.update({
        where: { id: a.id },
        data: { parentId: a.parent_id },
      });
    }

    await tx.activityDependency.createMany({
      data: state.dependencies.map((d) => ({
        id: d.id,
        predecessorActivityId: d.predecessor_activity_id,
        successorActivityId: d.successor_activity_id,
        type: d.type,
        lagDays: d.lag_days,
        deletedAt: d.deleted_at ? date(d.deleted_at) : null,
        deletedBy: d.deleted_by,
      })),
    });

    await tx.activityComment.createMany({
      data: state.comments.map((c) => ({
        id: c.id,
        activityId: c.activity_id,
        userId: c.user_id,
        authorName: c.author_name,
        body: c.body,
        createdAt: date(c.created_at),
      })),
    });

    await tx.activityHistory.createMany({
      data: state.history.map((h) => ({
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
        createdAt: date(h.created_at),
      })),
    });

    await tx.scheduleVersion.createMany({
      data: state.scheduleVersions.map((v) => ({
        id: v.id,
        scheduleId: v.schedule_id,
        versionNumber: v.version_number,
        versionLabel: v.version_label,
        createdBy: v.created_by,
        createdAt: date(v.created_at),
        dataDate: v.data_date,
        notes: v.notes,
        isCurrent: v.is_current,
      })),
    });

    await tx.activityVersion.createMany({
      data: state.activityVersions.map((v) => ({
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
        deletedAt: v.deleted_at ? date(v.deleted_at) : null,
      })),
    });

    await tx.dependencyVersion.createMany({
      data: state.dependencyVersions.map((v) => ({
        id: v.id,
        scheduleVersionId: v.schedule_version_id,
        dependencyId: v.dependency_id,
        predecessorActivityId: v.predecessor_activity_id,
        successorActivityId: v.successor_activity_id,
        type: v.type,
        lagDays: v.lag_days,
        deletedAt: v.deleted_at ? date(v.deleted_at) : null,
      })),
    });

    for (const s of state.schedules) {
      await tx.schedule.update({
        where: { id: s.id },
        data: { currentVersionId: s.current_version_id },
      });
    }
  });

  return state;
}

async function main() {
  const state = await seedDatabase();
  console.log(`Seeded ${state.projects.length} projects, ${state.schedules.length} schedules, ${state.activities.length} activities.`);
}

if (/\bseed\.ts$/i.test(process.argv[1] ?? "")) {
  main()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
