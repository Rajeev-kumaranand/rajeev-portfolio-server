// src/controllers/workProjectController.js
// Thin HTTP adapter — all business logic lives in workProjectService.js
// and projectMediaService.js.
const workProjectService  = require('../services/workProjectService');
const projectMediaService = require('../services/projectMediaService');
const respond             = require('../utils/respond');

/**
 * GET /api/work-projects
 * Returns all work projects ordered by sort_order ascending, each with media.
 * Public — no authentication required.
 *
 * Requirements: 4.1
 */
async function listWorkProjects(req, res, next) {
  try {
    const projects = await workProjectService.listWorkProjects();
    return respond.success(res, projects);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/work-projects/:slug
 * Returns a single work project by its slug, including all associated media.
 * Public — no authentication required.
 *
 * Requirements: 4.2, 4.3
 */
async function getWorkProjectBySlug(req, res, next) {
  try {
    const { slug } = req.params;
    const project = await workProjectService.getWorkProjectBySlug(slug);
    if (!project) {
      return respond.notFound(res, 'Work project not found');
    }
    return respond.success(res, project);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/work-projects
 * Creates a new work project record.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 4.4, 4.7, 4.8
 */
async function createWorkProject(req, res, next) {
  try {
    const project = await workProjectService.createWorkProject(req.body);
    return respond.created(res, project);
  } catch (err) {
    // Surface 400 and 409 errors directly; let others fall through to errorHandler
    if (err.status === 400) return respond.badRequest(res, err.message);
    if (err.status === 409) return respond.conflict(res, err.message);
    return next(err);
  }
}

/**
 * PUT /api/work-projects/:id
 * Updates a work project by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 4.5, 4.7, 4.8
 */
async function updateWorkProject(req, res, next) {
  try {
    const id = Number(req.params.id);
    const project = await workProjectService.updateWorkProject(id, req.body);
    return respond.success(res, project);
  } catch (err) {
    if (err.status === 400) return respond.badRequest(res, err.message);
    if (err.status === 404) return respond.notFound(res, err.message);
    if (err.status === 409) return respond.conflict(res, err.message);
    return next(err);
  }
}

/**
 * DELETE /api/work-projects/:id
 * Deletes a work project and its associated media (via FK CASCADE).
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 4.6
 */
async function deleteWorkProject(req, res, next) {
  try {
    const id = Number(req.params.id);
    await workProjectService.deleteWorkProject(id);
    return respond.noContent(res);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

// ---------------------------------------------------------------------------
// Project Media handlers
// ---------------------------------------------------------------------------

/**
 * GET /api/work-projects/:workProjectId/media
 * Returns all media items for the specified work project, ordered by sort_order ASC.
 * Public — no authentication required.
 *
 * Requirements: 5.1
 */
async function listMedia(req, res, next) {
  try {
    const media = await projectMediaService.listMedia(req.params.workProjectId);
    return respond.success(res, media);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/work-projects/:workProjectId/media
 * Creates a new media item linked to the specified work project.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 5.2, 5.5, 5.6
 */
async function createMedia(req, res, next) {
  try {
    const item = await projectMediaService.createMedia(req.params.workProjectId, req.body);
    return respond.created(res, item);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    if (err.status === 400) return respond.badRequest(res, err.message);
    return next(err);
  }
}

/**
 * PUT /api/work-projects/:workProjectId/media/:mediaId
 * Updates the specified media item.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 5.3, 5.5
 */
async function updateMedia(req, res, next) {
  try {
    const item = await projectMediaService.updateMedia(
      req.params.workProjectId,
      req.params.mediaId,
      req.body
    );
    return respond.success(res, item);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    if (err.status === 400) return respond.badRequest(res, err.message);
    return next(err);
  }
}

/**
 * DELETE /api/work-projects/:workProjectId/media/:mediaId
 * Deletes the specified media item.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 5.4
 */
async function deleteMedia(req, res, next) {
  try {
    await projectMediaService.deleteMedia(req.params.workProjectId, req.params.mediaId);
    return respond.noContent(res);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

module.exports = {
  listWorkProjects,
  getWorkProjectBySlug,
  createWorkProject,
  updateWorkProject,
  deleteWorkProject,
  listMedia,
  createMedia,
  updateMedia,
  deleteMedia,
};
