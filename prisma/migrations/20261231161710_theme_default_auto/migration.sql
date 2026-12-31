-- Room art follows the local time by default (SPECS.md §5.8). Nobody could pick a theme before Settings existed,
-- so the old default "night" was never a choice: move those users to "auto".
ALTER TABLE "users" ALTER COLUMN "theme" SET DEFAULT 'auto';
UPDATE "users" SET "theme" = 'auto' WHERE "theme" = 'night';
