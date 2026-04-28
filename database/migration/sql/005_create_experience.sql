-- 005_create_experience.sql
CREATE TABLE IF NOT EXISTS experience (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  company     VARCHAR(200) NOT NULL,
  role        VARCHAR(200) NOT NULL,
  type        VARCHAR(100) NULL,
  duration    VARCHAR(100) NULL,
  description TEXT         NULL,
  highlights  JSON         NULL,
  sort_order  INT          NOT NULL DEFAULT 0,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                    ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_experience_sort_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
