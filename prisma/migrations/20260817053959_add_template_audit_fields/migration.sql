/*
  Warnings:

  - You are about to drop the column `createdAt` on the `ProjectTemplate` table. All the data in the column will be lost.
  - You are about to drop the column `createdBy` on the `ProjectTemplate` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `ProjectTemplate` table. All the data in the column will be lost.
  - Added the required column `created_by` to the `ProjectTemplate` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `ProjectTemplate` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_by` to the `ProjectTemplate` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "ProjectTemplate" DROP COLUMN "createdAt",
DROP COLUMN "createdBy",
DROP COLUMN "updatedAt",
ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "created_by" TEXT NOT NULL,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "updated_by" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "ProjectTemplate" ADD CONSTRAINT "ProjectTemplate_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTemplate" ADD CONSTRAINT "ProjectTemplate_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
