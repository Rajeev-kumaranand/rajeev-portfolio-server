// src/controllers/techStackController.js
// Thin HTTP adapter — all business logic lives in techStackService.js.
const techStackService = require('../services/techStackService');
const respond          = require('../utils/respond');

// ---------------------------------------------------------------------------
// Group handlers
// ---------------------------------------------------------------------------

/**
 * GET /api/tech-stack
 * Returns all tech stack groups with their nested items, ordered by sort_order.
 * Public — no authentication required.
 *
 * Requirements: 7.1
 */
async function listGroups(req, res, next) {
  try {
    const groups = await techStackService.listGroups();
    return respond.success(res, groups);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/tech-stack/groups
 * Creates a new tech stack group.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 7.2
 */
async function createGroup(req, res, next) {
  try {
    const group = await techStackService.createGroup(req.body);
    return respond.created(res, group);
  } catch (err) {
    if (err.status === 400) return respond.badRequest(res, err.message);
    return next(err);
  }
}

/**
 * PUT /api/tech-stack/groups/:groupId
 * Updates a tech stack group's category name and/or sort_order.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 7.3, 7.8
 */
async function updateGroup(req, res, next) {
  try {
    const groupId = Number(req.params.groupId);
    const group = await techStackService.updateGroup(groupId, req.body);
    return respond.success(res, group);
  } catch (err) {
    if (err.status === 400) return respond.badRequest(res, err.message);
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

/**
 * DELETE /api/tech-stack/groups/:groupId
 * Deletes a tech stack group and all its items (cascade).
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 7.4, 7.8
 */
async function deleteGroup(req, res, next) {
  try {
    const groupId = Number(req.params.groupId);
    await techStackService.deleteGroup(groupId);
    return respond.noContent(res);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

// ---------------------------------------------------------------------------
// Item handlers
// ---------------------------------------------------------------------------

/**
 * POST /api/tech-stack/groups/:groupId/items
 * Creates a new tech stack item linked to the specified group.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 7.5, 7.8
 */
async function createItem(req, res, next) {
  try {
    const groupId = Number(req.params.groupId);
    const item = await techStackService.createItem(groupId, req.body);
    return respond.created(res, item);
  } catch (err) {
    if (err.status === 400) return respond.badRequest(res, err.message);
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

/**
 * PUT /api/tech-stack/groups/:groupId/items/:itemId
 * Updates a tech stack item that belongs to the specified group.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 7.6, 7.8
 */
async function updateItem(req, res, next) {
  try {
    const groupId = Number(req.params.groupId);
    const itemId  = Number(req.params.itemId);
    const item = await techStackService.updateItem(groupId, itemId, req.body);
    return respond.success(res, item);
  } catch (err) {
    if (err.status === 400) return respond.badRequest(res, err.message);
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

/**
 * DELETE /api/tech-stack/groups/:groupId/items/:itemId
 * Deletes a tech stack item that belongs to the specified group.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 7.7, 7.8
 */
async function deleteItem(req, res, next) {
  try {
    const groupId = Number(req.params.groupId);
    const itemId  = Number(req.params.itemId);
    await techStackService.deleteItem(groupId, itemId);
    return respond.noContent(res);
  } catch (err) {
    if (err.status === 404) return respond.notFound(res, err.message);
    return next(err);
  }
}

module.exports = {
  listGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  createItem,
  updateItem,
  deleteItem,
};
