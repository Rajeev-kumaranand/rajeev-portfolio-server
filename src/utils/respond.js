// utils/respond.js
// Uniform HTTP response helpers used across controllers.
// All error responses use the shape { error: "<message>" } per Requirement 12.3.

/**
 * Send a successful JSON response.
 *
 * @param {import('express').Response} res
 * @param {*}      data   - Payload to serialise as JSON
 * @param {number} [status=200] - HTTP status code
 */
function success(res, data, status = 200) {
  return res.status(status).json(data);
}

/**
 * Send a 201 Created JSON response.
 *
 * @param {import('express').Response} res
 * @param {*} data - Payload to serialise as JSON
 */
function created(res, data) {
  return res.status(201).json(data);
}

/**
 * Send a 204 No Content response (no body).
 *
 * @param {import('express').Response} res
 */
function noContent(res) {
  return res.status(204).end();
}

/**
 * Send a 404 Not Found error response.
 *
 * @param {import('express').Response} res
 * @param {string} msg - Human-readable error message
 */
function notFound(res, msg) {
  return res.status(404).json({ error: msg });
}

/**
 * Send a 400 Bad Request error response.
 *
 * @param {import('express').Response} res
 * @param {string} msg - Human-readable error message
 */
function badRequest(res, msg) {
  return res.status(400).json({ error: msg });
}

/**
 * Send a 401 Unauthorized error response.
 *
 * @param {import('express').Response} res
 * @param {string} msg - Human-readable error message
 */
function unauthorized(res, msg) {
  return res.status(401).json({ error: msg });
}

/**
 * Send a 409 Conflict error response.
 *
 * @param {import('express').Response} res
 * @param {string} msg - Human-readable error message
 */
function conflict(res, msg) {
  return res.status(409).json({ error: msg });
}

module.exports = {
  success,
  created,
  noContent,
  notFound,
  badRequest,
  unauthorized,
  conflict,
};
