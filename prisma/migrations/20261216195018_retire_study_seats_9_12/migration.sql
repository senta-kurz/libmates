-- The library now has 8 single-person tables. Retire the extra study seats without deleting them,
-- so past study sessions keep their seat reference. Retired seats are neither shown nor selectable
-- (the library and takeSeat only use zone = 'study').
UPDATE "seats" SET "zone" = 'retired' WHERE "id" IN ('study-09', 'study-10', 'study-11', 'study-12');
