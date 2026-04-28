-- 005_experience.sql
-- Seeds the experience record from client/src/data/profile.json (experience[0])
-- into the experience table.
-- Uses INSERT ... ON DUPLICATE KEY UPDATE for idempotency.

INSERT INTO experience (
  id,
  company,
  role,
  type,
  duration,
  description,
  highlights,
  sort_order
) VALUES (
  1,
  'JKC Softwares LLP',
  'Full Stack Developer',
  'Internship + Probation',
  'May 2025 - Dec 2025',
  'Worked across full-stack development lifecycle building production-level applications using MERN stack.',
  '["Developed scalable web applications using React.js, Node.js, Express.js, and MySQL","Built and redesigned company websites with modern UI and animations","Developed REST APIs with structured architecture (Routes, Controllers, Services)","Implemented JWT-based authentication and authorization","Worked on billing software system and e-commerce interfaces","Built admin dashboards with full CRUD operations","Applied SOLID principles and MVC architecture","Collaborated using Git and GitHub with code reviews"]',
  1
)
ON DUPLICATE KEY UPDATE
  company     = VALUES(company),
  role        = VALUES(role),
  type        = VALUES(type),
  duration    = VALUES(duration),
  description = VALUES(description),
  highlights  = VALUES(highlights),
  sort_order  = VALUES(sort_order);
