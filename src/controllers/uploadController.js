// src/controllers/uploadController.js
const multer  = require('multer');
const respond = require('../utils/respond');
const { normalizeMediaUrl } = require('../utils/normalizeMediaUrl');

/**
 * POST /api/upload
 * Handles file upload via multer middleware.
 * Returns { url: "/assets/uploads/<filename>" } on success.
 * Protected — requires valid JWT via authMiddleware.
 *
 * Requirements: 14.4, 14.6, 14.7, 14.8
 */
function uploadFile(req, res, next) {
  // Multer errors are caught by the middleware chain before reaching here
  // if the file was rejected. We handle them explicitly here for clarity.
  
  // Check if multer encountered an error
  if (req.fileValidationError) {
    return respond.badRequest(res, req.fileValidationError);
  }

  // Check if file was uploaded
  if (!req.file) {
    return respond.badRequest(res, 'No file uploaded');
  }

  // Return the URL where the file can be accessed — normalize to absolute URL
  const rawPath = `/assets/uploads/${req.file.filename}`;
  const url = normalizeMediaUrl(rawPath);
  return respond.success(res, { url });
}

/**
 * Multer error handler middleware.
 * Converts multer-specific errors to user-friendly messages.
 * Must be used after upload.single() in the route chain.
 */
function handleMulterError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return respond.badRequest(res, 'File too large. Maximum size is 50 MB');
    }
    return respond.badRequest(res, err.message);
  }
  
  if (err) {
    // Custom error from fileFilter (unsupported file type)
    if (err.message === 'Unsupported file type') {
      return respond.badRequest(res, 'Unsupported file type');
    }
    return respond.badRequest(res, err.message);
  }
  
  next();
}

module.exports = { uploadFile, handleMulterError };
