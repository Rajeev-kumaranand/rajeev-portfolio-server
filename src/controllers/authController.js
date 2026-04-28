// src/controllers/authController.js
const authService = require('../services/authService');
const respond     = require('../utils/respond');

/**
 * POST /api/auth/login
 * Validates credentials and returns a JWT on success.
 *
 * Requirements: 1.1, 1.2
 */
async function login(req, res, next) {
  const { username, password } = req.body;
  // console.log(req.body)

  if (!username || !password) {
    return respond.badRequest(res, 'username and password are required');
  }

  try {
    const { token, admin } = await authService.login(username, password);
    return respond.success(res, { token, admin });
  } catch (err) {
    // authService throws plain errors for invalid credentials;
    // wrap them as 401 so errorHandler sends the right status.
    return next({ status: 401, message: err.message });
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated admin's id and username.
 * req.admin is set by authMiddleware.
 *
 * Requirements: 1.6
 */
async function getMe(req, res, next) {
  try {
    const admin = await authService.getMe(req.admin.id);
    return respond.success(res, admin);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/auth/settings
 * Updates the authenticated admin's username and/or password.
 * Requires currentPassword to be provided.
 * req.admin is set by authMiddleware.
 *
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
 */
async function updateSettings(req, res, next) {
  const { currentPassword, newUsername, newPassword } = req.body;

  if (!currentPassword) {
    return respond.badRequest(res, 'currentPassword is required');
  }

  try {
    const admin = await authService.updateSettings(req.admin.id, {
      currentPassword,
      newUsername,
      newPassword,
    });
    return respond.success(res, admin);
  } catch (err) {
    return next(err);
  }
}

module.exports = { login, getMe, updateSettings };
