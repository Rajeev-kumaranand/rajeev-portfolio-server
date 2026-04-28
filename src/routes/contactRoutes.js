// src/routes/contactRoutes.js
// Mounted at /api/contact in src/app.js
const { Router }          = require('express');
const contactController   = require('../controllers/contactController');
const authMiddleware      = require('../middleware/authMiddleware');

const router = Router();

// POST /api/contact — public (visitor submits a message)
router.post('/', contactController.submitMessage);

// GET /api/contact — protected (admin reads all messages)
router.get('/', authMiddleware, contactController.listMessages);

// DELETE /api/contact/:id — protected (admin deletes a message)
router.delete('/:id', authMiddleware, contactController.deleteMessage);

module.exports = router;
