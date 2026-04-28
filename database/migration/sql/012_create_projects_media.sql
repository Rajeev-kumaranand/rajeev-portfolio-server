-- 012_create_projects_media.sql
-- Creates a media table for regular projects (distinct from work_projects media).
CREATE TABLE IF NOT EXISTS projects_media (
  id          INT UNSIGNED          NOT NULL AUTO_INCREMENT,
  project_id  INT UNSIGNED          NOT NULL,
  type        ENUM('image','video') NOT NULL,
  src         VARCHAR(500)          NOT NULL,
  alt         VARCHAR(300)          NULL,
  sort_order  INT                   NOT NULL DEFAULT 0,
  created_at  DATETIME              NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME              NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_pm_project_id (project_id),
  INDEX idx_pm_sort_order (sort_order),
  CONSTRAINT fk_pm_project
    FOREIGN KEY (project_id) REFERENCES projects (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
