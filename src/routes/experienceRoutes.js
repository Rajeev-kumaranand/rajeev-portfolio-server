// src/routes/experienceRoutes.js
// Mounted at /api/experience in src/app.js
const { Router }             = require('express');
const experienceController   = require('../controllers/experienceController');
const authMiddleware         = require('../middleware/authMiddleware');

const router = Router();

// GET /api/experience — public
router.get('/', experienceController.listExperience);

// POST /api/experience — protected (admin only)
router.post('/', authMiddleware, experienceController.createExperience);

// PUT /api/experience/:id — protected
router.put('/:id', authMiddleware, experienceController.updateExperience);

// DELETE /api/experience/:id — protected
router.delete('/:id', authMiddleware, experienceController.deleteExperience);

module.exports = router;
