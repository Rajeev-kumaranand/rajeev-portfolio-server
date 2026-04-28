-- 006_create_gallery.sql
CREATE TABLE IF NOT EXISTS gallery (
  id          INT UNSIGNED          NOT NULL AUTO_INCREMENT,
  type        ENUM('image','video') NOT NULL,
  src         VARCHAR(500)          NOT NULL,
  alt         VARCHAR(300)          NULL,
  caption     VARCHAR(500)          NULL,
  sort_order  INT                   NOT NULL DEFAULT 0,
  created_at  DATETIME              NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME              NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_gallery_sort_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
