-- 007_footer.sql
-- Seeds footer content from client/src/data/footerData.js into the footer_content table
-- as a JSON blob in the singleton row (id = 1).
-- Uses INSERT ... ON DUPLICATE KEY UPDATE for idempotency.

INSERT INTO footer_content (id, content) VALUES (
  1,
  '{"cta":{"heading":"Let\'s build something great","subline":"Open to full-time roles, freelance projects, and collaborations.","buttonLabel":"Get in Touch"},"navGroups":[{"title":"General","links":[{"label":"Home","href":"/","external":false},{"label":"About","href":"/about","external":false},{"label":"Work","href":"/work","external":false},{"label":"Projects","href":"#projects","external":false}]},{"title":"Explore","links":[{"label":"Gallery","href":"#gallery","external":false},{"label":"Blog","href":"#blog","external":false}]},{"title":"Quick Access","links":[{"label":"Resume","href":"/assets/resume/resume.pdf","external":true},{"label":"Contact","href":"#contact","external":false},{"label":"Email","href":"mailto:rajeevanand954649@gmail.com","external":true},{"label":"GitHub","href":"https://github.com/Rajeev-kumaranand","external":true},{"label":"LinkedIn","href":"https://linkedin.com/in/rajeev-anand","external":true},{"label":"Phone","href":"tel:+918527213632","external":true}]}],"socialLinks":[{"label":"GitHub","href":"https://github.com/Rajeev-kumaranand","icon":"github"},{"label":"LinkedIn","href":"https://linkedin.com/in/rajeev-anand","icon":"linkedin"},{"label":"Email","href":"mailto:rajeevanand954649@gmail.com","icon":"mail"},{"label":"Phone","href":"tel:+918527213632","icon":"phone"}],"signature":{"name":"Rajeev Anand","role":"Full Stack Developer (MERN Stack)","tagline":"Crafting scalable digital experiences — one commit at a time."},"legalLinks":[{"label":"Privacy Policy","href":"#privacy"},{"label":"Terms of Service","href":"#terms"}],"badge":{"enabled":true,"label":"Open to Work","sublabel":"Available for opportunities"}}'
)
ON DUPLICATE KEY UPDATE
  content = VALUES(content);
