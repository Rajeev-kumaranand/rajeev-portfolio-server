-- 003_create_projects.sql
CREATE TABLE IF NOT EXISTS projects (
  id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  project_id  VARCHAR(100)  NOT NULL,
  title       VARCHAR(200)  NOT NULL,
  description TEXT          NULL,
  tech        JSON          NOT NULL,
  features    JSON          NULL,
  live        VARCHAR(255)  NULL,
  github      VARCHAR(255)  NULL,
  image       VARCHAR(255)  NULL,
  video       VARCHAR(255)  NULL,
  featured    TINYINT(1)    NOT NULL DEFAULT 0,
  sort_order  INT           NOT NULL DEFAULT 0,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                                     ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_projects_project_id (project_id),
  INDEX idx_projects_featured   (featured),
  INDEX idx_projects_sort_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
