-- 002_profile.sql
-- Seeds profile data from client/src/data/profile.json into the profile table (id = 1)
INSERT INTO profile (
  id,
  name,
  role,
  location,
  email,
  phone,
  github,
  bio,
  hero,
  skills,
  education,
  resume
) VALUES (
  1,
  'Rajeev Anand',
  'Full Stack Developer (MERN Stack)',
  'Delhi, India',
  'rajeevanand954649@gmail.com',
  '+91 8527213632',
  'https://github.com/Rajeev-kumaranand',
  'Full Stack Developer with hands-on industry experience building scalable web applications using the MERN stack. Skilled in developing modern frontend applications using React.js and backend systems using Node.js, Express.js, MySQL, and MongoDB. Experienced in building production-level platforms including billing software systems, company websites, and admin dashboards.',
  '{"title":"I build scalable and modern web applications","subtitle":"Turning ideas into seamless digital experiences","ctaText":"Let\'s Connect","backgroundImage":"/assets/images/Main_Hero_Section_Background_image_1.png.","backgroundVideo":"/assets/videos/hero-bg.mp4"}',
  '{"frontend":["React.js","JavaScript","HTML","Tailwind CSS","CSS Modules","Responsive UI","Framer Motion","GSAP","Swiper.js"],"backend":["Node.js","Express.js","REST APIs","JWT Authentication","Middleware Security","MVC Architecture"],"database":["MySQL","MongoDB (Mongoose)"],"tools":["Git","GitHub","Postman","Axios"],"principles":["SOLID","DRY","Clean Code","Modular Architecture"],"currentlyLearning":["System Design"]}',
  '[{"degree":"Diploma in Computer Engineering","institute":"Ambedkar DSEU, Shakarpur","duration":"2023 - 2026"},{"degree":"Bachelor of Computer Applications (BCA)","institute":"IGNOU","duration":"2025 - Present"},{"degree":"Senior Secondary (12th)","board":"CBSE","duration":"2022 - 2023"}]',
  '/assets/resume/resume.pdf'
)
ON DUPLICATE KEY UPDATE
  name       = VALUES(name),
  role       = VALUES(role),
  location   = VALUES(location),
  email      = VALUES(email),
  phone      = VALUES(phone),
  github     = VALUES(github),
  bio        = VALUES(bio),
  hero       = VALUES(hero),
  skills     = VALUES(skills),
  education  = VALUES(education),
  resume     = VALUES(resume);
