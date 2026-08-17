-- CreateTable
CREATE TABLE "ProjectTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateSchedule" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "TemplateSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateActivity" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "parentId" TEXT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "durationDays" INTEGER,
    "isMilestone" BOOLEAN NOT NULL DEFAULT false,
    "isCritical" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TemplateActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateDependency" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "predecessorActivityId" TEXT NOT NULL,
    "successorActivityId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "lagDays" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TemplateDependency_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TemplateSchedule_templateId_key" ON "TemplateSchedule"("templateId");

-- CreateIndex
CREATE INDEX "TemplateActivity_scheduleId_idx" ON "TemplateActivity"("scheduleId");

-- CreateIndex
CREATE INDEX "TemplateActivity_parentId_idx" ON "TemplateActivity"("parentId");

-- CreateIndex
CREATE INDEX "TemplateDependency_scheduleId_idx" ON "TemplateDependency"("scheduleId");

-- CreateIndex
CREATE INDEX "TemplateDependency_predecessorActivityId_idx" ON "TemplateDependency"("predecessorActivityId");

-- CreateIndex
CREATE INDEX "TemplateDependency_successorActivityId_idx" ON "TemplateDependency"("successorActivityId");

-- AddForeignKey
ALTER TABLE "TemplateSchedule" ADD CONSTRAINT "TemplateSchedule_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ProjectTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateActivity" ADD CONSTRAINT "TemplateActivity_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "TemplateSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateActivity" ADD CONSTRAINT "TemplateActivity_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "TemplateActivity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateDependency" ADD CONSTRAINT "TemplateDependency_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "TemplateSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateDependency" ADD CONSTRAINT "TemplateDependency_predecessorActivityId_fkey" FOREIGN KEY ("predecessorActivityId") REFERENCES "TemplateActivity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateDependency" ADD CONSTRAINT "TemplateDependency_successorActivityId_fkey" FOREIGN KEY ("successorActivityId") REFERENCES "TemplateActivity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
