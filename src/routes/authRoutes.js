// src/routes/authRoutes.js
const { Router }      = require('express');
const authController  = require('../controllers/authController');
const authMiddleware  = require('../middleware/authMiddleware');

const router = Router();

// POST /api/auth/login — public
router.post('/login', authController.login);

// GET /api/auth/me — protected
router.get('/me', authMiddleware, authController.getMe);

// PUT /api/auth/settings — protected
router.put('/settings', authMiddleware, authController.updateSettings);

module.exports = router;
