-- Add authentication and project-template models from the existing Prisma schema.

CREATE TABLE "users" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'MEMBER',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

CREATE TABLE "sessions" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

CREATE TABLE "project_templates" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "category" TEXT,
  "status" TEXT NOT NULL DEFAULT 'Draft',
  "createdBy" TEXT NOT NULL,
  "updatedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "template_schedules" (
  "id" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  CONSTRAINT "template_schedules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "template_schedules_templateId_key" ON "template_schedules"("templateId");

CREATE TABLE "template_activities" (
  "id" TEXT NOT NULL,
  "scheduleId" TEXT NOT NULL,
  "parentId" TEXT,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "durationDays" INTEGER,
  "isMilestone" BOOLEAN NOT NULL DEFAULT false,
  "isCritical" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "template_activities_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "template_activities_scheduleId_idx" ON "template_activities"("scheduleId");
CREATE INDEX "template_activities_parentId_idx" ON "template_activities"("parentId");

CREATE TABLE "template_dependencies" (
  "id" TEXT NOT NULL,
  "scheduleId" TEXT NOT NULL,
  "predecessorActivityId" TEXT NOT NULL,
  "successorActivityId" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'FS',
  "lagDays" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "template_dependencies_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "template_dependencies_scheduleId_idx" ON "template_dependencies"("scheduleId");
CREATE INDEX "template_dependencies_predecessorActivityId_idx" ON "template_dependencies"("predecessorActivityId");
CREATE INDEX "template_dependencies_successorActivityId_idx" ON "template_dependencies"("successorActivityId");

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_templates" ADD CONSTRAINT "project_templates_createdBy_fkey"
  FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "project_templates" ADD CONSTRAINT "project_templates_updatedBy_fkey"
  FOREIGN KEY ("updatedBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "template_schedules" ADD CONSTRAINT "template_schedules_templateId_fkey"
  FOREIGN KEY ("templateId") REFERENCES "project_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "template_activities" ADD CONSTRAINT "template_activities_scheduleId_fkey"
  FOREIGN KEY ("scheduleId") REFERENCES "template_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "template_activities" ADD CONSTRAINT "template_activities_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "template_activities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "template_dependencies" ADD CONSTRAINT "template_dependencies_scheduleId_fkey"
  FOREIGN KEY ("scheduleId") REFERENCES "template_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "template_dependencies" ADD CONSTRAINT "template_dependencies_predecessorActivityId_fkey"
  FOREIGN KEY ("predecessorActivityId") REFERENCES "template_activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "template_dependencies" ADD CONSTRAINT "template_dependencies_successorActivityId_fkey"
  FOREIGN KEY ("successorActivityId") REFERENCES "template_activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
