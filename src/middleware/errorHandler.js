// src/middleware/errorHandler.js

/**
 * Global Express error handler (4-argument signature required by Express).
 * Logs the full error stack to the console and responds with a consistent
 * JSON shape: { error: "<message>" } and the appropriate HTTP status code.
 *
 * Usage: mount as the LAST middleware in app.js after all routes.
 *
 * Requirements: 12.2, 12.3
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Always log the full stack for server-side debugging
  console.error(err.stack || err);

  const status  = err.status  || 500;
  const message = err.message || 'Internal server error';

  res.status(status).json({ error: message });
}

module.exports = errorHandler;
