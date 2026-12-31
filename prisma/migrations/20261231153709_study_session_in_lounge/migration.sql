-- Community Room visits (SPECS.md §5.3): the session is on an open-ended break while the user is in the lounge.
-- AlterTable
ALTER TABLE "study_sessions" ADD COLUMN     "in_lounge" BOOLEAN NOT NULL DEFAULT false;

