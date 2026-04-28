// src/routes/footerRoutes.js
const { Router } = require('express');
const footerController = require('../controllers/footerController');
const authMiddleware = require('../middleware/authMiddleware');

const router = Router();

// GET /api/footer — public
router.get('/', footerController.getFooter);

// PUT /api/footer — protected
router.put('/', authMiddleware, footerController.updateFooter);

module.exports = router;