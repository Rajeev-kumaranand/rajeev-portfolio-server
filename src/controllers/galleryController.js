// src/controllers/galleryController.js
// Thin HTTP adapter — all business logic lives in galleryService.js.
const galleryService = require('../services/galleryService');
const respond        = require('../utils/respond');

/**
 * GET /api/gallery
 * Returns all gallery items ordered by sort_order ascending.
 * Public — no authentication required.
 *
 * Requirements: 8.1
 */
async function listGallery(req, res, next) {
  try {
    const records = await galleryService.listGallery();
    return respond.success(res, records);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/gallery
 * Creates a new gallery item.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 8.2, 8.5, 8.6
 */
async function createGalleryItem(req, res, next) {
  try {
    const record = await galleryService.createGalleryItem(req.body);
    return respond.created(res, record);
  } catch (err) {
    if (err.status === 400) {
      return respond.badRequest(res, err.message);
    }
    return next(err);
  }
}

/**
 * PUT /api/gallery/:id
 * Updates a gallery item by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 8.3, 8.5, 8.6
 */
async function updateGalleryItem(req, res, next) {
  try {
    const id = Number(req.params.id);
    const record = await galleryService.updateGalleryItem(id, req.body);
    return respond.success(res, record);
  } catch (err) {
    if (err.status === 400) {
      return respond.badRequest(res, err.message);
    }
    if (err.status === 404) {
      return respond.notFound(res, err.message);
    }
    return next(err);
  }
}

/**
 * DELETE /api/gallery/:id
 * Deletes a gallery item by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 8.4, 8.6
 */
async function deleteGalleryItem(req, res, next) {
  try {
    const id = Number(req.params.id);
    await galleryService.deleteGalleryItem(id);
    return respond.noContent(res);
  } catch (err) {
    if (err.status === 404) {
      return respond.notFound(res, err.message);
    }
    return next(err);
  }
}

module.exports = {
  listGallery,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem,
};
