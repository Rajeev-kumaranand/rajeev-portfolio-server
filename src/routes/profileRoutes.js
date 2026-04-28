// src/routes/profileRoutes.js
// Mounted at /api/profile in src/app.js
const { Router }        = require('express');
const profileController = require('../controllers/profileController');
const authMiddleware    = require('../middleware/authMiddleware');

const router = Router();

// GET /api/profile — public
router.get('/', profileController.getProfile);

// PUT /api/profile — protected (admin only)
router.put('/', authMiddleware, profileController.updateProfile);

module.exports = router;
