-- 001_admins.sql
-- Default admin: username=admin, password=admin123 (bcrypt cost 10)
-- Replace the hash below with: bcrypt.hashSync("admin123", 10)
INSERT IGNORE INTO admins (username, password_hash)
VALUES (
  'admin',
  '$2a$10$kVDSDPePi2RbpxypqCEZ7.aiTT8JDA7ocSd4GFiKSn6jahf8U1312'
);
