// src/middleware/authMiddleware.js
const jwt = require('jsonwebtoken');

/**
 * Extracts and verifies the JWT from the Authorization: Bearer <token> header.
 * On success: sets req.admin = { id, username } and calls next().
 * On failure: calls next({ status: 401, message: "..." }).
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next({ status: 401, message: 'Authorization header missing or malformed' });
  }

  const token = authHeader.slice(7); // strip "Bearer "

  if (!token) {
    return next({ status: 401, message: 'Token not provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = { id: decoded.id, username: decoded.username };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next({ status: 401, message: 'Token has expired' });
    }
    return next({ status: 401, message: 'Invalid or malformed token' });
  }
}

module.exports = authMiddleware;
