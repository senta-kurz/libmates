-- AlterTable
ALTER TABLE "study_sessions" ADD COLUMN     "break_ends_at" TIMESTAMP(3),
ADD COLUMN     "break_seconds" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "break_started_at" TIMESTAMP(3);
