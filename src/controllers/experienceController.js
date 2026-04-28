// src/controllers/experienceController.js
// Thin HTTP adapter — all business logic lives in experienceService.js.
const experienceService = require('../services/experienceService');
const respond           = require('../utils/respond');

/**
 * GET /api/experience
 * Returns all experience records ordered by sort_order ascending.
 * Public — no authentication required.
 *
 * Requirements: 6.1
 */
async function listExperience(req, res, next) {
  try {
    const records = await experienceService.listExperience();
    return respond.success(res, records);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/experience
 * Creates a new experience record.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 6.2, 6.5
 */
async function createExperience(req, res, next) {
  try {
    const record = await experienceService.createExperience(req.body);
    return respond.created(res, record);
  } catch (err) {
    if (err.status === 400) {
      return respond.badRequest(res, err.message);
    }
    return next(err);
  }
}

/**
 * PUT /api/experience/:id
 * Updates an experience record by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 6.3, 6.5, 6.6
 */
async function updateExperience(req, res, next) {
  try {
    const id = Number(req.params.id);
    const record = await experienceService.updateExperience(id, req.body);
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
 * DELETE /api/experience/:id
 * Deletes an experience record by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 6.4, 6.6
 */
async function deleteExperience(req, res, next) {
  try {
    const id = Number(req.params.id);
    await experienceService.deleteExperience(id);
    return respond.noContent(res);
  } catch (err) {
    if (err.status === 404) {
      return respond.notFound(res, err.message);
    }
    return next(err);
  }
}

module.exports = {
  listExperience,
  createExperience,
  updateExperience,
  deleteExperience,
};
