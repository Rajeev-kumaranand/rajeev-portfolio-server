-- 006_tech_stack.sql
-- Seeds all tech stack groups and items from client/src/data/aboutPageData.js
-- into tech_stack_groups and tech_stack_items tables.
-- sort_order reflects the original display order of the static data.
-- Uses INSERT ... ON DUPLICATE KEY UPDATE for idempotency.
-- Icon values are stored as string identifiers (component names are resolved at render time).

-- ── Tech Stack Groups ─────────────────────────────────────────────────────────

INSERT INTO tech_stack_groups (
  id,
  category,
  sort_order
) VALUES
(1, 'Frontend',  1),
(2, 'Backend',   2),
(3, 'Database',  3),
(4, 'Tools',     4),
(5, 'Practices', 5)
ON DUPLICATE KEY UPDATE
  category   = VALUES(category),
  sort_order = VALUES(sort_order);

-- ── Tech Stack Items ──────────────────────────────────────────────────────────

INSERT INTO tech_stack_items (
  id,
  group_id,
  label,
  icon,
  sort_order
) VALUES
-- Frontend (group_id = 1)
(1,  1, 'React.js',      'Code2',         1),
(2,  1, 'JavaScript',    NULL,            2),
(3,  1, 'HTML',          'Globe',         3),
(4,  1, 'CSS Modules',   'Layers',        4),
(5,  1, 'Tailwind CSS',  'Wind',          5),
(6,  1, 'Framer Motion', 'Zap',           6),
(7,  1, 'GSAP',          'Flame',         7),
-- Backend (group_id = 2)
(8,  2, 'Node.js',       'Server',        1),
(9,  2, 'Express.js',    NULL,            2),
(10, 2, 'REST APIs',     'Workflow',      3),
(11, 2, 'JWT Auth',      'Lock',          4),
(12, 2, 'MVC',           'LayoutTemplate',5),
-- Database (group_id = 3)
(13, 3, 'MySQL',         'Database',      1),
(14, 3, 'MongoDB',       NULL,            2),
(15, 3, 'Mongoose',      NULL,            3),
-- Tools (group_id = 4)
(16, 4, 'Git',           'GitBranch',     1),
(17, 4, 'GitHub',        NULL,            2),
(18, 4, 'Postman',       'Send',          3),
(19, 4, 'Axios',         NULL,            4),
(20, 4, 'Vite',          'Wrench',        5),
-- Practices (group_id = 5)
(21, 5, 'SOLID',         'BookOpen',      1),
(22, 5, 'DRY',           NULL,            2),
(23, 5, 'Clean Code',    NULL,            3),
(24, 5, 'Modular Arch',  'Box',           4)
ON DUPLICATE KEY UPDATE
  group_id   = VALUES(group_id),
  label      = VALUES(label),
  icon       = VALUES(icon),
  sort_order = VALUES(sort_order);
