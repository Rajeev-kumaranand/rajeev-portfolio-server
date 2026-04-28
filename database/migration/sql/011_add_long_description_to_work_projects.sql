-- 011_add_long_description_to_work_projects.sql
ALTER TABLE work_projects
ADD COLUMN long_description TEXT NULL
AFTER description;
