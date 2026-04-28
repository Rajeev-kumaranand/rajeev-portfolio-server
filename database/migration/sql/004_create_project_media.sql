-- 004_create_project_media.sql
CREATE TABLE IF NOT EXISTS work_projects (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug              VARCHAR(100) NOT NULL,
  title             VARCHAR(200) NOT NULL,
  subheading        VARCHAR(300) NULL,
  description       TEXT         NULL,
  contribution_type ENUM('Full Product','Feature Contribution','Worked On Module') NOT NULL,
  tech_stack        JSON         NULL,
  featured          TINYINT(1)   NOT NULL DEFAULT 0,
  sort_order        INT          NOT NULL DEFAULT 0,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                          ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_wp_slug   (slug),
  INDEX idx_wp_sort_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_media (
  id               INT UNSIGNED          NOT NULL AUTO_INCREMENT,
  work_project_id  INT UNSIGNED          NOT NULL,
  type             ENUM('image','video') NOT NULL,
  src              VARCHAR(500)          NOT NULL,
  alt              VARCHAR(300)          NULL,
  sort_order       INT                   NOT NULL DEFAULT 0,
  created_at       DATETIME              NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME              NOT NULL DEFAULT CURRENT_TIMESTAMP
                                                  ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_pm_work_project_id (work_project_id),
  INDEX idx_pm_sort_order      (sort_order),
  CONSTRAINT fk_pm_work_project
    FOREIGN KEY (work_project_id) REFERENCES work_projects (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
