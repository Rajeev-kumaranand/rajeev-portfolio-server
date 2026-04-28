// src/controllers/footerController.js
const footerService = require('../services/footerService');
const respond = require('../utils/respond');

/**
 * GET /api/footer
 * Returns the footer content object.
 * This endpoint is public.
 *
 * Requirements: 13.5, 8.2
 */
async function getFooter(req, res, next) {
  try {
    const content = await footerService.getFooter();
    return respond.success(res, content);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/footer
 * Updates the footer content with a partial or full footer content object.
 * This endpoint requires JWT authentication.
 *
 * Requirements: 13.6, 8.3
 */
async function updateFooter(req, res, next) {
  try {
    const updatedContent = await footerService.updateFooter(req.body);
    return respond.success(res, updatedContent);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getFooter, updateFooter };