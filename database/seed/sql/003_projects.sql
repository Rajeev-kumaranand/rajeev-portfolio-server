-- 003_projects.sql
-- Seeds all projects from client/src/data/projects.json into the projects table
-- sort_order reflects the original display order of the static data

INSERT INTO projects (
  project_id,
  title,
  description,
  tech,
  features,
  live,
  github,
  image,
  video,
  featured,
  sort_order
) VALUES
(
  'marine-website',
  'Marine Equipment Website & Admin Dashboard',
  'Dynamic website with a custom admin panel for managing products, testimonials, leads, quotations, and subscribers.',
  '["React.js","Node.js","Express.js","MySQL"]',
  '["Admin dashboard with CRUD operations","Product management with images/videos","Lead and quotation management","Email subscriber system"]',
  'https://aashumarine.com',
  '',
  '/assets/images/project1.png',
  '/assets/videos/project1.mp4',
  1,
  1
),
(
  'social-media-app',
  'Social Media Platform',
  'Full-stack social media platform with authentication, posts, likes, profiles, and search functionality.',
  '["React","Redux Toolkit","Node.js","Express.js","MongoDB"]',
  '["User authentication","Post creation with images","Like system","User profiles","Search functionality"]',
  'https://frontend-social-media-app-eight.vercel.app',
  '',
  '/assets/images/project2.png',
  '/assets/videos/project2.mp4',
  1,
  2
),
(
  'billing-software',
  'IndiaBills Billing Software Website',
  'Dynamic billing software website integrated with backend APIs and database-driven content.',
  '["Node.js","Express.js","MySQL"]',
  '["API integration","Dynamic content rendering","Backend-driven architecture"]',
  '',
  '',
  '/assets/images/project3.png',
  '/assets/videos/project3.mp4',
  0,
  3
)
ON DUPLICATE KEY UPDATE
  title       = VALUES(title),
  description = VALUES(description),
  tech        = VALUES(tech),
  features    = VALUES(features),
  live        = VALUES(live),
  github      = VALUES(github),
  image       = VALUES(image),
  video       = VALUES(video),
  featured    = VALUES(featured),
  sort_order  = VALUES(sort_order);
