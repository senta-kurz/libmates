-- Uninterrupted study stretches, for single_session_minutes quests (SPECS.md §5.4).
-- AlterTable
ALTER TABLE "study_sessions" ADD COLUMN     "longest_stretch_seconds" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stretch_started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

