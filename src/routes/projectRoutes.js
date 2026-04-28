// src/routes/projectRoutes.js
// Mounted at /api/projects in src/app.js
const { Router }         = require('express');
const projectController  = require('../controllers/projectController');
const authMiddleware     = require('../middleware/authMiddleware');

const router = Router();

// GET /api/projects — public (optional ?featured=true filter)
router.get('/', projectController.listProjects);

// GET /api/projects/:id — public (:id is the string project_id)
router.get('/:id', projectController.getProjectById);

// POST /api/projects — protected (admin only)
router.post('/', authMiddleware, projectController.createProject);

// PUT /api/projects/:id — protected (:id is the numeric DB id)
router.put('/:id', authMiddleware, projectController.updateProject);

// DELETE /api/projects/:id — protected (:id is the numeric DB id)
router.delete('/:id', authMiddleware, projectController.deleteProject);

// ---------------------------------------------------------------------------
// Project Media sub-routes  (/:projectId/media)
// ---------------------------------------------------------------------------

// GET /api/projects/:projectId/media — public
router.get('/:projectId/media', projectController.listMedia);

// POST /api/projects/:projectId/media — protected
router.post('/:projectId/media', authMiddleware, projectController.createMedia);

// PUT /api/projects/:projectId/media/:mediaId — protected
router.put('/:projectId/media/:mediaId', authMiddleware, projectController.updateMedia);

// DELETE /api/projects/:projectId/media/:mediaId — protected
router.delete('/:projectId/media/:mediaId', authMiddleware, projectController.deleteMedia);

module.exports = router;
