// src/routes/galleryRoutes.js
// Mounted at /api/gallery in src/app.js
const { Router }       = require('express');
const galleryController = require('../controllers/galleryController');
const authMiddleware   = require('../middleware/authMiddleware');

const router = Router();

// GET /api/gallery — public
router.get('/', galleryController.listGallery);

// POST /api/gallery — protected (admin only)
router.post('/', authMiddleware, galleryController.createGalleryItem);

// PUT /api/gallery/:id — protected
router.put('/:id', authMiddleware, galleryController.updateGalleryItem);

// DELETE /api/gallery/:id — protected
router.delete('/:id', authMiddleware, galleryController.deleteGalleryItem);

module.exports = router;
