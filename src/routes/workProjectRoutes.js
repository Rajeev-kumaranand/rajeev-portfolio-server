// src/routes/workProjectRoutes.js
// Mounted at /api/work-projects in src/app.js
const { Router }             = require('express');
const workProjectController  = require('../controllers/workProjectController');
const authMiddleware         = require('../middleware/authMiddleware');

const router = Router();

// ---------------------------------------------------------------------------
// Work Project routes
// ---------------------------------------------------------------------------

// GET /api/work-projects — public (returns all work projects with media)
router.get('/', workProjectController.listWorkProjects);

// GET /api/work-projects/:slug — public (:slug is the URL-safe slug)
router.get('/:slug', workProjectController.getWorkProjectBySlug);

// POST /api/work-projects — protected (admin only)
router.post('/', authMiddleware, workProjectController.createWorkProject);

// PUT /api/work-projects/:id — protected (:id is the numeric DB id)
router.put('/:id', authMiddleware, workProjectController.updateWorkProject);

// DELETE /api/work-projects/:id — protected (:id is the numeric DB id)
router.delete('/:id', authMiddleware, workProjectController.deleteWorkProject);

// ---------------------------------------------------------------------------
// Project Media sub-routes  (/:workProjectId/media)
// Requirements: 5.1, 5.2, 5.3, 5.4
// ---------------------------------------------------------------------------

// GET /api/work-projects/:workProjectId/media — public
router.get('/:workProjectId/media', workProjectController.listMedia);

// POST /api/work-projects/:workProjectId/media — protected
router.post('/:workProjectId/media', authMiddleware, workProjectController.createMedia);

// PUT /api/work-projects/:workProjectId/media/:mediaId — protected
router.put('/:workProjectId/media/:mediaId', authMiddleware, workProjectController.updateMedia);

// DELETE /api/work-projects/:workProjectId/media/:mediaId — protected
router.delete('/:workProjectId/media/:mediaId', authMiddleware, workProjectController.deleteMedia);

module.exports = router;
