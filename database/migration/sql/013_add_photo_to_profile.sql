-- 013_add_photo_to_profile.sql
-- Adds a profile photo URL column to the profile table.
-- Safe to run only once; column is already present after initial migration.
ALTER TABLE profile ADD COLUMN photo VARCHAR(500) NULL AFTER resume;
