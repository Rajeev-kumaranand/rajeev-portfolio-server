-- 004_work_projects.sql
-- Seeds all work projects from client/src/data/workProjects.js into the work_projects table
-- and their media items into the project_media table.
-- sort_order reflects the original display order of the static data.
-- Uses INSERT ... ON DUPLICATE KEY UPDATE for idempotency.

-- ── Work Projects ─────────────────────────────────────────────────────────────

INSERT INTO work_projects (
  id,
  slug,
  title,
  subheading,
  description,
  contribution_type,
  tech_stack,
  featured,
  sort_order
) VALUES
(
  1,
  'portfolio-platform',
  'Portfolio Platform',
  'A full-stack developer portfolio with dynamic content management.',
  'Designed and built a performant React + Vite portfolio from the ground up. The platform features a dark-theme design system, smooth Framer Motion animations, a contact form with email integration, and a fully responsive layout optimized for all screen sizes.',
  'Full Product',
  '["React","Vite","Framer Motion","CSS Modules","Node.js"]',
  1,
  1
),
(
  2,
  'e-commerce-dashboard',
  'E-Commerce Dashboard',
  'An analytics and order management dashboard for online retailers.',
  'Contributed key features to an e-commerce admin dashboard including real-time order tracking, inventory management tables, and a sales analytics module with interactive charts. Focused on performance optimization and accessible UI patterns.',
  'Feature Contribution',
  '["React","TypeScript","Recharts","REST API","Tailwind CSS"]',
  0,
  2
),
(
  3,
  'real-time-chat-module',
  'Real-Time Chat Module',
  'A WebSocket-powered chat module integrated into an existing SaaS product.',
  'Worked on the real-time messaging module of a SaaS collaboration tool. Implemented WebSocket event handling, message threading UI, read receipts, and typing indicators. Ensured seamless integration with the existing component library and state management layer.',
  'Worked On Module',
  '["React","Socket.io","Redux Toolkit","CSS Modules","Jest"]',
  0,
  3
)
ON DUPLICATE KEY UPDATE
  slug              = VALUES(slug),
  title             = VALUES(title),
  subheading        = VALUES(subheading),
  description       = VALUES(description),
  contribution_type = VALUES(contribution_type),
  tech_stack        = VALUES(tech_stack),
  featured          = VALUES(featured),
  sort_order        = VALUES(sort_order);

-- ── Project Media ─────────────────────────────────────────────────────────────
-- Media items are keyed by (work_project_id, sort_order) via the primary key id.
-- We use explicit ids so ON DUPLICATE KEY UPDATE is reliable across re-runs.

INSERT INTO project_media (
  id,
  work_project_id,
  type,
  src,
  alt,
  sort_order
) VALUES
-- Portfolio Platform media (work_project_id = 1)
(
  1,
  1,
  'image',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'Portfolio platform hero section screenshot',
  1
),
(
  2,
  1,
  'image',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'Portfolio platform projects section screenshot',
  2
),
(
  3,
  1,
  'image',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'Portfolio platform contact section screenshot',
  3
),
-- E-Commerce Dashboard media (work_project_id = 2)
(
  4,
  2,
  'image',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'E-commerce dashboard overview screenshot',
  1
),
(
  5,
  2,
  'image',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'E-commerce dashboard analytics chart screenshot',
  2
),
(
  6,
  2,
  'video',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'E-commerce dashboard order management demo',
  3
),
-- Real-Time Chat Module media (work_project_id = 3)
(
  7,
  3,
  'image',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'Real-time chat module conversation view screenshot',
  1
),
(
  8,
  3,
  'image',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'Real-time chat module thread view screenshot',
  2
),
(
  9,
  3,
  'video',
  '/assets/images/Main_Hero_Section_Background_image_1.png',
  'Real-time chat module typing indicator demo',
  3
)
ON DUPLICATE KEY UPDATE
  work_project_id = VALUES(work_project_id),
  type            = VALUES(type),
  src             = VALUES(src),
  alt             = VALUES(alt),
  sort_order      = VALUES(sort_order);
