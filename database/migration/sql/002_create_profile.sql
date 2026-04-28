-- 002_create_profile.sql
CREATE TABLE IF NOT EXISTS profile (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name       VARCHAR(100) NOT NULL,
  role       VARCHAR(150) NOT NULL,
  location   VARCHAR(100) NULL,
  email      VARCHAR(150) NULL,
  phone      VARCHAR(30)  NULL,
  github     VARCHAR(255) NULL,
  bio        TEXT         NULL,
  hero       JSON         NULL,
  skills     JSON         NULL,
  education  JSON         NULL,
  resume     VARCHAR(255) NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                   ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed the singleton row immediately so it always exists
INSERT IGNORE INTO profile (id, name, role) VALUES (1, 'Admin', 'Developer');
