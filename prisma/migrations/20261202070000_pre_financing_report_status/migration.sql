-- CreateEnum
CREATE TYPE "PreFinancingReportStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "pre_financing_reports" ADD COLUMN "status" "PreFinancingReportStatus" NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX "pre_financing_reports_status_idx" ON "pre_financing_reports"("status");
