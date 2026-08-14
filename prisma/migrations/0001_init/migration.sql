CREATE TABLE "users" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_email_key" UNIQUE ("email")
);

CREATE TABLE "projects" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "created_by" TEXT NOT NULL,
  "start_date" TEXT NOT NULL,
  "finish_date" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "projects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "projects_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "project_members" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "joined_at" TIMESTAMPTZ NOT NULL,
  "invited_by" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "project_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_members_project_id_user_id_key" UNIQUE ("project_id", "user_id"),
  CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "project_members_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "membership_history" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "member_user_id" TEXT NOT NULL,
  "performed_by_user_id" TEXT NOT NULL,
  "performed_by_name" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "old_role" TEXT,
  "new_role" TEXT,
  "reason" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "membership_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "membership_history_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "membership_history_member_user_id_fkey" FOREIGN KEY ("member_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "membership_history_performed_by_user_id_fkey" FOREIGN KEY ("performed_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "schedules" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "data_date" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  "last_committed_at" TIMESTAMPTZ NOT NULL,
  "current_version_id" TEXT,
  CONSTRAINT "schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "schedules_current_version_id_key" UNIQUE ("current_version_id"),
  CONSTRAINT "schedules_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "schedules_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "plans" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "schedule_id" TEXT,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "plans_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "plans_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "plans_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "plans_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "activities" (
  "id" TEXT NOT NULL,
  "schedule_id" TEXT NOT NULL,
  "parent_id" TEXT,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "start_date" TEXT NOT NULL,
  "finish_date" TEXT NOT NULL,
  "planned_start" TEXT,
  "planned_finish" TEXT,
  "actual_start" TEXT,
  "actual_finish" TEXT,
  "percent_complete" INTEGER NOT NULL,
  "status" TEXT NOT NULL,
  "is_milestone" BOOLEAN NOT NULL,
  "is_critical" BOOLEAN NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  "created_by" TEXT NOT NULL,
  "updated_by" TEXT NOT NULL,
  "deleted_at" TIMESTAMPTZ,
  "deleted_by" TEXT,
  "deletion_reason" TEXT,
  CONSTRAINT "activities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activities_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activities_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activities_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activities_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activities_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "activity_dependencies" (
  "id" TEXT NOT NULL,
  "predecessor_activity_id" TEXT NOT NULL,
  "successor_activity_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "lag_days" INTEGER NOT NULL,
  "deleted_at" TIMESTAMPTZ,
  "deleted_by" TEXT,
  CONSTRAINT "activity_dependencies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activity_dependencies_predecessor_fkey" FOREIGN KEY ("predecessor_activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activity_dependencies_successor_fkey" FOREIGN KEY ("successor_activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activity_dependencies_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "activity_comments" (
  "id" TEXT NOT NULL,
  "activity_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "author_name" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "activity_comments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activity_comments_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activity_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "activity_history" (
  "id" TEXT NOT NULL,
  "activity_id" TEXT,
  "project_id" TEXT NOT NULL,
  "schedule_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "user_name" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "field_name" TEXT,
  "old_value" TEXT,
  "new_value" TEXT,
  "reason" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "activity_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activity_history_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activity_history_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activity_history_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activity_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "schedule_versions" (
  "id" TEXT NOT NULL,
  "schedule_id" TEXT NOT NULL,
  "version_number" INTEGER NOT NULL,
  "version_label" TEXT NOT NULL,
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL,
  "data_date" TEXT NOT NULL,
  "notes" TEXT,
  "is_current" BOOLEAN NOT NULL,
  CONSTRAINT "schedule_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "schedule_versions_schedule_id_version_number_key" UNIQUE ("schedule_id", "version_number"),
  CONSTRAINT "schedule_versions_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "schedule_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "activity_versions" (
  "id" TEXT NOT NULL,
  "schedule_version_id" TEXT NOT NULL,
  "activity_id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "parent_id" TEXT,
  "start_date" TEXT NOT NULL,
  "finish_date" TEXT NOT NULL,
  "planned_start" TEXT,
  "planned_finish" TEXT,
  "actual_start" TEXT,
  "actual_finish" TEXT,
  "percent_complete" INTEGER NOT NULL,
  "status" TEXT NOT NULL,
  "is_milestone" BOOLEAN NOT NULL,
  "is_critical" BOOLEAN NOT NULL,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "activity_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activity_versions_schedule_version_id_fkey" FOREIGN KEY ("schedule_version_id") REFERENCES "schedule_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "activity_versions_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "dependency_versions" (
  "id" TEXT NOT NULL,
  "schedule_version_id" TEXT NOT NULL,
  "dependency_id" TEXT NOT NULL,
  "predecessor_activity_id" TEXT NOT NULL,
  "successor_activity_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "lag_days" INTEGER NOT NULL,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "dependency_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "dependency_versions_schedule_version_id_fkey" FOREIGN KEY ("schedule_version_id") REFERENCES "schedule_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "dependency_versions_dependency_id_fkey" FOREIGN KEY ("dependency_id") REFERENCES "activity_dependencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "dependency_versions_predecessor_fkey" FOREIGN KEY ("predecessor_activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "dependency_versions_successor_fkey" FOREIGN KEY ("successor_activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "projects_created_by_idx" ON "projects"("created_by");
CREATE INDEX "project_members_user_project_status_idx" ON "project_members"("user_id", "project_id", "status");
CREATE INDEX "membership_history_project_created_idx" ON "membership_history"("project_id", "created_at");
CREATE INDEX "membership_history_member_project_idx" ON "membership_history"("member_user_id", "project_id");
CREATE INDEX "schedules_project_id_idx" ON "schedules"("project_id");
CREATE INDEX "plans_project_id_idx" ON "plans"("project_id");
CREATE INDEX "plans_schedule_id_idx" ON "plans"("schedule_id");
CREATE INDEX "activities_schedule_id_idx" ON "activities"("schedule_id");
CREATE INDEX "activities_parent_id_idx" ON "activities"("parent_id");
CREATE INDEX "activities_schedule_deleted_idx" ON "activities"("schedule_id", "deleted_at");
CREATE INDEX "activity_dependencies_predecessor_idx" ON "activity_dependencies"("predecessor_activity_id");
CREATE INDEX "activity_dependencies_successor_idx" ON "activity_dependencies"("successor_activity_id");
CREATE INDEX "activity_dependencies_deleted_idx" ON "activity_dependencies"("deleted_at");
CREATE INDEX "activity_comments_activity_created_idx" ON "activity_comments"("activity_id", "created_at");
CREATE INDEX "activity_history_activity_id_idx" ON "activity_history"("activity_id");
CREATE INDEX "activity_history_schedule_created_idx" ON "activity_history"("schedule_id", "created_at");
CREATE INDEX "activity_history_project_created_idx" ON "activity_history"("project_id", "created_at");
CREATE INDEX "schedule_versions_schedule_created_idx" ON "schedule_versions"("schedule_id", "created_at");
CREATE INDEX "activity_versions_schedule_version_idx" ON "activity_versions"("schedule_version_id");
CREATE INDEX "activity_versions_activity_id_idx" ON "activity_versions"("activity_id");
CREATE INDEX "dependency_versions_schedule_version_idx" ON "dependency_versions"("schedule_version_id");
CREATE INDEX "dependency_versions_dependency_id_idx" ON "dependency_versions"("dependency_id");

CREATE UNIQUE INDEX "schedule_versions_one_current_idx" ON "schedule_versions"("schedule_id") WHERE "is_current" = TRUE;
CREATE UNIQUE INDEX "activity_dependencies_one_live_pair_idx" ON "activity_dependencies"("predecessor_activity_id", "successor_activity_id") WHERE "deleted_at" IS NULL;

ALTER TABLE "schedules" ADD CONSTRAINT "schedules_current_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "schedule_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
