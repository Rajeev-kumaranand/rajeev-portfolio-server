// src/controllers/projectController.js
// Thin HTTP adapter — all business logic lives in projectService.js.
const projectService       = require('../services/projectService');
const projectsMediaService = require('../services/projectsMediaService');
const respond              = require('../utils/respond');

/**
 * GET /api/projects
 * Returns all projects ordered by sort_order ascending.
 * Accepts optional ?featured=true query param to filter to featured projects.
 * Public — no authentication required.
 *
 * Requirements: 3.1, 3.8
 */
async function listProjects(req, res, next) {
  try {
    const featured = req.query.featured === 'true';
    const projects = await projectService.listProjects(featured);
    return respond.success(res, projects);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/projects/:id
 * Returns a single project by its string project_id (e.g. "marine-website").
 * Public — no authentication required.
 *
 * Requirements: 3.2, 3.3
 */
async function getProjectById(req, res, next) {
  try {
    const id = req.params.id; // string project_id
    const project = await projectService.getProjectById(id);
    if (!project) {
      return respond.notFound(res, 'Project not found');
    }
    return respond.success(res, project);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/projects
 * Creates a new project record.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 3.4, 3.7
 */
async function createProject(req, res, next) {
  try {
    const project = await projectService.createProject(req.body);
    return respond.created(res, project);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/projects/:id
 * Updates a project by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 3.5, 3.7
 */
async function updateProject(req, res, next) {
  try {
    const id = Number(req.params.id); // numeric DB id
    const project = await projectService.updateProject(id, req.body);
    return respond.success(res, project);
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/projects/:id
 * Deletes a project by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 3.6
 */
async function deleteProject(req, res, next) {
  try {
    const id = Number(req.params.id); // numeric DB id
    await projectService.deleteProject(id);
    return respond.noContent(res);
  } catch (err) {
    return next(err);
  }
}

// ---------------------------------------------------------------------------
// Project Media handlers
// ---------------------------------------------------------------------------

/**
 * GET /api/projects/:projectId/media
 * Returns all media items for the specified project, ordered by sort_order ASC.
 * Public — no authentication required.
 */
async function listMedia(req, res, next) {
  try {
    const media = await projectsMediaService.listMedia(req.params.projectId);
    return respond.success(res, media);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/projects/:projectId/media
 * Creates a new media item linked to the specified project.
 * Protected — requires valid JWT via authMiddleware.
 */
async function createMedia(req, res, next) {
  try {
    const item = await projectsMediaService.createMedia(req.params.projectId, req.body);
    return respond.created(res, item);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    if (err.status === 400) return respond.badRequest(res, err.message);
    return next(err);
  }
}

/**
 * PUT /api/projects/:projectId/media/:mediaId
 * Updates the specified media item.
 * Protected — requires valid JWT via authMiddleware.
 */
async function updateMedia(req, res, next) {
  try {
    const item = await projectsMediaService.updateMedia(
      req.params.projectId,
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
 * DELETE /api/projects/:projectId/media/:mediaId
 * Deletes the specified media item.
 * Protected — requires valid JWT via authMiddleware.
 */
async function deleteMedia(req, res, next) {
  try {
    await projectsMediaService.deleteMedia(req.params.projectId, req.params.mediaId);
    return respond.noContent(res);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

module.exports = {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  listMedia,
  createMedia,
  updateMedia,
  deleteMedia,
};
