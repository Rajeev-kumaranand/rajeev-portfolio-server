// src/app.js
const path         = require('path');
const express      = require('express');
const cors         = require('cors');

const authRoutes        = require('./routes/authRoutes');
const profileRoutes     = require('./routes/profileRoutes');
const projectRoutes     = require('./routes/projectRoutes');
const workProjectRoutes = require('./routes/workProjectRoutes');
const experienceRoutes  = require('./routes/experienceRoutes');
const techStackRoutes   = require('./routes/techStackRoutes');
const galleryRoutes     = require('./routes/galleryRoutes');
const contactRoutes     = require('./routes/contactRoutes');
const uploadRoutes      = require('./routes/uploadRoutes');
const footerRoutes      = require('./routes/footerRoutes');
const errorHandler      = require('./middleware/errorHandler');

const app = express();

// ── CORS ──────────────────────────────────────────────────────────────────────
// When CORS_ORIGIN is "*" allow all origins; otherwise restrict to the
// configured origin string.
const corsOrigin = process.env.CORS_ORIGIN;
const corsOptions = corsOrigin === '*'
  ? { origin: '*' }
  : { origin: corsOrigin, credentials: true };

app.use(cors(corsOptions));

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));

// ── Static assets ─────────────────────────────────────────────────────────────
// Serve server/public/assets/ at /assets with a 1-day browser cache.
app.use(
  '/assets',
  express.static(path.join(__dirname, '..', 'public', 'assets'), {
    maxAge: '1d',
    setHeaders(res) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    },
  })
);

// ── Health endpoint ───────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/profile',       profileRoutes);
app.use('/api/projects',      projectRoutes);
app.use('/api/work-projects', workProjectRoutes);
app.use('/api/experience',    experienceRoutes);
app.use('/api/tech-stack',    techStackRoutes);
app.use('/api/gallery',       galleryRoutes);
app.use('/api/contact',       contactRoutes);
app.use('/api/upload',        uploadRoutes);
app.use('/api/footer',        footerRoutes);

// ── Global error handler (must be last) ──────────────────────────────────────
app.use(errorHandler);

module.exports = app;
