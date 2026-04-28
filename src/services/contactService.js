// src/services/contactService.js
// All business logic for the Contact Messages domain.
// Uses raw parameterised SQL via the mysql2/promise pool.
const pool = require('../../database/db');
const { isNonEmptyString, isValidEmail } = require('../utils/validate');

/**
 * Validate and insert a new contact message.
 *
 * @param {object} data
 * @param {string} data.name    - Required, non-empty, ≤100 chars
 * @param {string} data.email   - Required, valid email format
 * @param {string} data.message - Required, non-empty, ≤2000 chars
 * @param {string} [data.subject] - Optional, no validation
 * @returns {Promise<{ message: string, id: number }>}
 * @throws {{ status: 400, message: string }} on validation failure
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5
 */
async function submitMessage(data) {
  const { name, email, subject, message } = data;

  // Validate name: non-empty string, ≤100 chars
  if (!isNonEmptyString(name, 100)) {
    throw { status: 400, message: 'name is required and must be a non-empty string of at most 100 characters' };
  }

  // Validate email: valid email format
  if (!isValidEmail(email)) {
    throw { status: 400, message: 'email must be a valid email address' };
  }

  // Validate message: non-empty string, ≤2000 chars
  if (!isNonEmptyString(message, 2000)) {
    throw { status: 400, message: 'message is required and must be a non-empty string of at most 2000 characters' };
  }

  const [result] = await pool.query(
    `INSERT INTO contact_messages (name, email, subject, message)
     VALUES (?, ?, ?, ?)`,
    [name, email, subject ?? null, message]
  );

  return { message: 'Message sent successfully', id: result.insertId };
}

/**
 * List all contact messages ordered by created_at descending.
 *
 * @returns {Promise<object[]>} Array of contact_messages rows
 * Requirements: 9.6
 */
async function listMessages() {
  const [rows] = await pool.query(
    'SELECT * FROM contact_messages ORDER BY created_at DESC'
  );
  return rows;
}

/**
 * Delete a contact message by its numeric id.
 *
 * @param {number|string} id - Numeric primary key id
 * @returns {Promise<void>}
 * @throws {{ status: 404, message: string }} if no row was affected
 * Requirements: 9.7, 9.8
 */
async function deleteMessage(id) {
  const [result] = await pool.query(
    'DELETE FROM contact_messages WHERE id = ?',
    [id]
  );

  if (result.affectedRows === 0) {
    throw { status: 404, message: 'Message not found' };
  }
}

module.exports = {
  submitMessage,
  listMessages,
  deleteMessage,
};
