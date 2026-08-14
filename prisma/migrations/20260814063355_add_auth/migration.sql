-- AlterTable
ALTER TABLE "activities" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "deleted_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "activity_comments" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "activity_dependencies" ALTER COLUMN "deleted_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "activity_history" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "activity_versions" ALTER COLUMN "deleted_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "dependency_versions" ALTER COLUMN "deleted_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "membership_history" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "plans" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "project_members" ALTER COLUMN "joined_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "projects" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "schedule_versions" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "schedules" ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "last_committed_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "password_hash" TEXT,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- RenameForeignKey
ALTER TABLE "activity_dependencies" RENAME CONSTRAINT "activity_dependencies_predecessor_fkey" TO "activity_dependencies_predecessor_activity_id_fkey";

-- RenameForeignKey
ALTER TABLE "activity_dependencies" RENAME CONSTRAINT "activity_dependencies_successor_fkey" TO "activity_dependencies_successor_activity_id_fkey";

-- RenameForeignKey
ALTER TABLE "dependency_versions" RENAME CONSTRAINT "dependency_versions_predecessor_fkey" TO "dependency_versions_predecessor_activity_id_fkey";

-- RenameForeignKey
ALTER TABLE "dependency_versions" RENAME CONSTRAINT "dependency_versions_successor_fkey" TO "dependency_versions_successor_activity_id_fkey";

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "activities_schedule_deleted_idx" RENAME TO "activities_schedule_id_deleted_at_idx";

-- RenameIndex
ALTER INDEX "activity_comments_activity_created_idx" RENAME TO "activity_comments_activity_id_created_at_idx";

-- RenameIndex
ALTER INDEX "activity_dependencies_deleted_idx" RENAME TO "activity_dependencies_deleted_at_idx";

-- RenameIndex
ALTER INDEX "activity_dependencies_predecessor_idx" RENAME TO "activity_dependencies_predecessor_activity_id_idx";

-- RenameIndex
ALTER INDEX "activity_dependencies_successor_idx" RENAME TO "activity_dependencies_successor_activity_id_idx";

-- RenameIndex
ALTER INDEX "activity_history_project_created_idx" RENAME TO "activity_history_project_id_created_at_idx";

-- RenameIndex
ALTER INDEX "activity_history_schedule_created_idx" RENAME TO "activity_history_schedule_id_created_at_idx";

-- RenameIndex
ALTER INDEX "activity_versions_schedule_version_idx" RENAME TO "activity_versions_schedule_version_id_idx";

-- RenameIndex
ALTER INDEX "dependency_versions_schedule_version_idx" RENAME TO "dependency_versions_schedule_version_id_idx";

-- RenameIndex
ALTER INDEX "membership_history_member_project_idx" RENAME TO "membership_history_member_user_id_project_id_idx";

-- RenameIndex
ALTER INDEX "membership_history_project_created_idx" RENAME TO "membership_history_project_id_created_at_idx";

-- RenameIndex
ALTER INDEX "project_members_user_project_status_idx" RENAME TO "project_members_user_id_project_id_status_idx";

-- RenameIndex
ALTER INDEX "schedule_versions_schedule_created_idx" RENAME TO "schedule_versions_schedule_id_created_at_idx";
