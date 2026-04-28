// src/controllers/contactController.js
// Thin HTTP adapter — all business logic lives in contactService.js.
const contactService = require('../services/contactService');
const respond        = require('../utils/respond');

/**
 * POST /api/contact
 * Validates and stores a new contact message.
 * Public — no authentication required.
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5
 */
async function submitMessage(req, res, next) {
  try {
    const result = await contactService.submitMessage(req.body);
    return respond.created(res, result);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/contact
 * Returns all contact messages ordered by created_at descending.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 9.6
 */
async function listMessages(req, res, next) {
  try {
    const messages = await contactService.listMessages();
    return respond.success(res, messages);
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/contact/:id
 * Deletes a contact message by its numeric DB id.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 9.7, 9.8
 */
async function deleteMessage(req, res, next) {
  try {
    await contactService.deleteMessage(req.params.id);
    return respond.noContent(res);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  submitMessage,
  listMessages,
  deleteMessage,
};
