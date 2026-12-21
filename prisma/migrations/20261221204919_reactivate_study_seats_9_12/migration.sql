-- The library fits 12 tables again (smaller furniture): bring back the seats retired in 20261216195018.
UPDATE "seats" SET "zone" = 'study' WHERE "id" IN ('study-09', 'study-10', 'study-11', 'study-12') AND "zone" = 'retired';
