// src/services/authService.js
const bcrypt = require('bcrypt');
const jwt    = require('jsonwebtoken');
const pool   = require('../../database/db');

/**
 * Authenticate an admin by username and password.
 * Returns a signed JWT and the admin's public fields on success.
 *
 * @param {string} username
 * @param {string} password
 * @returns {{ token: string, admin: { id: number, username: string } }}
 * @throws {Error} "Invalid credentials" when username not found or password wrong
 *
 * Requirements: 1.1, 1.2, 1.3
 */
async function login(username, password) {
  const [rows] = await pool.query(
    'SELECT id, username, password_hash FROM admins WHERE username = ?',
    [username]
  );

  if (rows.length === 0) {
    throw new Error('Invalid credentials');
  }

  const row = rows[0];

  const passwordMatch = await bcrypt.compare(password, row.password_hash);
  if (!passwordMatch) {
    throw new Error('Invalid credentials');
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const token = jwt.sign(
    { id: row.id, username: row.username },
    process.env.JWT_SECRET,
    { expiresIn }
  );

  return {
    token,
    admin: { id: row.id, username: row.username },
  };
}

/**
 * Retrieve the authenticated admin's public profile by id.
 *
 * @param {number} id
 * @returns {{ id: number, username: string }}
 * @throws {{ status: 404, message: string }} when admin not found
 *
 * Requirements: 1.6
 */
async function getMe(id) {
  const [rows] = await pool.query(
    'SELECT id, username FROM admins WHERE id = ?',
    [id]
  );

  if (rows.length === 0) {
    const err = new Error('Admin not found');
    err.status = 404;
    throw err;
  }

  const row = rows[0];
  return { id: row.id, username: row.username };
}

/**
 * Update the authenticated admin's username and/or password.
 *
 * @param {number} adminId
 * @param {{ currentPassword: string, newUsername?: string, newPassword?: string }} options
 * @returns {{ id: number, username: string }}
 * @throws {{ status: 401, message: string }} when currentPassword does not match
 * @throws {{ status: 409, message: string }} when newUsername is already taken
 *
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
 */
async function updateSettings(adminId, { currentPassword, newUsername, newPassword }) {
  // Fetch the current admin record including the password hash
  const [rows] = await pool.query(
    'SELECT id, username, password_hash FROM admins WHERE id = ?',
    [adminId]
  );

  if (rows.length === 0) {
    const err = new Error('Admin not found');
    err.status = 404;
    throw err;
  }

  const admin = rows[0];

  // Verify current password before applying any changes (Req 10.2, 10.3)
  const passwordMatch = await bcrypt.compare(currentPassword, admin.password_hash);
  if (!passwordMatch) {
    const err = new Error('Current password is incorrect');
    err.status = 401;
    throw err;
  }

  // Check username uniqueness if a new username is requested (Req 10.5)
  if (newUsername !== undefined && newUsername !== null && newUsername !== '') {
    const [existing] = await pool.query(
      'SELECT id FROM admins WHERE username = ? AND id != ?',
      [newUsername, adminId]
    );
    if (existing.length > 0) {
      const err = new Error('Username already taken');
      err.status = 409;
      throw err;
    }
  }

  // Build the UPDATE statement dynamically based on what was provided
  const updates = [];
  const params = [];

  if (newUsername !== undefined && newUsername !== null && newUsername !== '') {
    updates.push('username = ?');
    params.push(newUsername);
  }

  if (newPassword !== undefined && newPassword !== null && newPassword !== '') {
    // Hash the new password at cost factor 10 (Req 10.4)
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    updates.push('password_hash = ?');
    params.push(hashedPassword);
  }

  if (updates.length > 0) {
    params.push(adminId);
    await pool.query(
      `UPDATE admins SET ${updates.join(', ')} WHERE id = ?`,
      params
    );
  }

  // Return the updated admin record
  const [updated] = await pool.query(
    'SELECT id, username FROM admins WHERE id = ?',
    [adminId]
  );

  return { id: updated[0].id, username: updated[0].username };
}

module.exports = { login, getMe, updateSettings };
