// src/routes/uploadRoutes.js
// Mounted at /api/upload in src/app.js
const { Router }        = require('express');
const uploadController  = require('../controllers/uploadController');
const authMiddleware    = require('../middleware/authMiddleware');
const upload            = require('../middleware/upload');

const router = Router();

// POST /api/upload — protected (admin only)
// Accepts a single file with field name 'file'
router.post(
  '/',
  authMiddleware,
  upload.single('file'),
  uploadController.handleMulterError,
  uploadController.uploadFile
);

module.exports = router;
