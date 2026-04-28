-- 010_add_long_description_to_projects.sql
ALTER TABLE projects
ADD COLUMN long_description TEXT NULL
AFTER description;
