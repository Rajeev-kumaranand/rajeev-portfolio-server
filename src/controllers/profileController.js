// src/controllers/profileController.js
const profileService = require('../services/profileService');
const respond        = require('../utils/respond');

/**
 * GET /api/profile
 * Returns the singleton profile record.
 * Public — no authentication required.
 *
 * Requirements: 2.1, 2.5
 */
async function getProfile(req, res, next) {
  try {
    const profile = await profileService.getProfile();
    return respond.success(res, profile);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/profile
 * Updates the singleton profile with the supplied fields.
 * Returns HTTP 400 when no recognised fields are present.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 2.2, 2.3
 */
async function updateProfile(req, res, next) {
  try {
    const updatedProfile = await profileService.updateProfile(req.body);
    return respond.success(res, updatedProfile);
  } catch (err) {
    // profileService rejects with status 400 when no recognised fields supplied
    if (err.status === 400) {
      return respond.badRequest(res, err.message);
    }
    return next(err);
  }
}

module.exports = { getProfile, updateProfile };
