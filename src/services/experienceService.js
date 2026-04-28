// src/services/experienceService.js
// All business logic for the Experience domain.
// Uses raw parameterised SQL via the mysql2/promise pool.
const pool = require('../../database/db');
const { isValidHighlights } = require('../utils/validate');

/**
 * Parse the `highlights` JSON column on a row returned from MySQL.
 * mysql2 may return JSON columns as strings depending on config/version.
 *
 * @param {object} row - Raw row from the database
 * @returns {object} Row with highlights parsed to an array (or null)
 */
function parseRow(row) {
  if (!row) return row;
  const result = { ...row };
  if (typeof result.highlights === 'string') {
    try {
      result.highlights = JSON.parse(result.highlights);
    } catch {
      // Leave as-is if parsing fails
    }
  }
  return result;
}

/**
 * List all experience records ordered by sort_order ascending.
 *
 * @returns {Promise<object[]>} Array of experience rows
 * Requirements: 6.1
 */
async function listExperience() {
  const [rows] = await pool.query(
    'SELECT * FROM experience ORDER BY sort_order ASC'
  );
  return rows.map(parseRow);
}

/**
 * Create a new experience record.
 *
 * @param {object} data - Experience data
 * @param {string} data.company - Required company name
 * @param {string} data.role - Required role/job title
 * @param {string} [data.type] - Optional employment type (e.g. "Internship")
 * @param {string} [data.duration] - Optional duration string (e.g. "May 2025 - Dec 2025")
 * @param {string} [data.description] - Optional description
 * @param {string[]} [data.highlights] - Optional array of highlight strings
 * @param {number} [data.sort_order] - Optional sort order (default 0)
 * @returns {Promise<object>} The newly created experience row
 * @throws {Error} status 400 if highlights is provided but invalid
 * Requirements: 6.2, 6.5
 */
async function createExperience(data) {
  const { company, role, type, duration, description, highlights, sort_order } = data;

  // Validate highlights if provided
  if (Object.prototype.hasOwnProperty.call(data, 'highlights')) {
    if (!isValidHighlights(highlights)) {
      throw Object.assign(
        new Error('highlights must be an array of strings'),
        { status: 400 }
      );
    }
  }

  const [result] = await pool.query(
    `INSERT INTO experience
      (company, role, type, duration, description, highlights, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      company,
      role,
      type ?? null,
      duration ?? null,
      description ?? null,
      highlights != null ? JSON.stringify(highlights) : null,
      sort_order ?? 0,
    ]
  );

  // Fetch and return the newly created row
  const [rows] = await pool.query(
    'SELECT * FROM experience WHERE id = ?',
    [result.insertId]
  );
  return parseRow(rows[0]);
}

/**
 * Update an experience record by its numeric id.
 * Only supplied fields are updated (dynamic SET clause).
 *
 * @param {number} id - Numeric primary key id
 * @param {object} data - Partial experience payload
 * @returns {Promise<object>} The updated experience row
 * @throws {Error} status 400 if no recognised fields supplied
 * @throws {Error} status 400 if highlights is provided but invalid
 * @throws {Error} status 404 if no row was affected
 * Requirements: 6.3, 6.5, 6.6
 */
async function updateExperience(id, data) {
  const ALLOWED_FIELDS = [
    'company',
    'role',
    'type',
    'duration',
    'description',
    'highlights',
    'sort_order',
  ];

  // Validate highlights if supplied
  if (Object.prototype.hasOwnProperty.call(data, 'highlights')) {
    if (!isValidHighlights(data.highlights)) {
      throw Object.assign(
        new Error('highlights must be an array of strings'),
        { status: 400 }
      );
    }
  }

  // Filter to only supplied, allowed fields
  const updates = ALLOWED_FIELDS.filter(
    (key) => Object.prototype.hasOwnProperty.call(data, key)
  );

  if (updates.length === 0) {
    throw Object.assign(
      new Error('No recognised fields supplied'),
      { status: 400 }
    );
  }

  // Build parameterised SET clause
  const setClauses = updates.map((key) => `\`${key}\` = ?`).join(', ');
  const values = updates.map((key) => {
    if (key === 'highlights') {
      const val = data[key];
      return val != null ? JSON.stringify(val) : null;
    }
    return data[key];
  });

  // Append the WHERE id = ? parameter
  values.push(id);

  const [result] = await pool.query(
    `UPDATE experience SET ${setClauses} WHERE id = ?`,
    values
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Experience record not found'), { status: 404 });
  }

  // Fetch and return the updated row
  const [rows] = await pool.query(
    'SELECT * FROM experience WHERE id = ?',
    [id]
  );
  return parseRow(rows[0]);
}

/**
 * Delete an experience record by its numeric id.
 *
 * @param {number} id - Numeric primary key id
 * @returns {Promise<void>}
 * @throws {Error} status 404 if no row was affected
 * Requirements: 6.4, 6.6
 */
async function deleteExperience(id) {
  const [result] = await pool.query(
    'DELETE FROM experience WHERE id = ?',
    [id]
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Experience record not found'), { status: 404 });
  }
}

module.exports = {
  listExperience,
  createExperience,
  updateExperience,
  deleteExperience,
};
