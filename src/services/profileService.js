// src/services/profileService.js
const pool = require('../../database/db');
const { normalizeMediaUrl } = require('../utils/normalizeMediaUrl');

// The recognised fields that may be updated via PUT /api/profile.
// JSON fields (hero, skills, education) are stored as MySQL JSON columns
// and must be serialised before writing and parsed on read if needed.
const RECOGNISED_FIELDS = [
  'name',
  'role',
  'location',
  'email',
  'phone',
  'github',
  'bio',
  'hero',
  'skills',
  'education',
  'resume',
  'photo',
];

// Fields stored as JSON in MySQL — must be JSON.stringify'd before INSERT/UPDATE.
const JSON_FIELDS = new Set(['hero', 'skills', 'education']);

/**
 * Parse JSON fields on a profile row returned from MySQL.
 * mysql2 automatically parses JSON columns, but we guard against cases
 * where the value is already a string (e.g. older mysql2 versions or
 * non-JSON column types).
 *
 * @param {object} row - Raw row from the database
 * @returns {object} Row with JSON fields parsed to objects/arrays
 */
function parseJsonFields(row) {
  if (!row) return row;
  const result = { ...row };
  for (const field of JSON_FIELDS) {
    if (typeof result[field] === 'string') {
      try {
        result[field] = JSON.parse(result[field]);
      } catch {
        // Leave as-is if parsing fails
      }
    }
  }
  return result;
}

/**
 * Retrieve the singleton profile record (id = 1).
 *
 * @returns {Promise<object>} The profile row with JSON fields parsed
 * Requirements: 2.1, 2.4, 2.5
 */
async function getProfile() {
  const [rows] = await pool.query(
    'SELECT * FROM profile WHERE id = 1'
  );
  return parseJsonFields(rows[0]);
}

/**
 * Update the singleton profile record with the supplied fields.
 * Only recognised fields are applied; unrecognised keys are ignored.
 * Rejects with an error if no recognised fields are present in `fields`.
 *
 * @param {object} fields - Partial or full profile payload from the request body
 * @returns {Promise<object>} The updated profile row
 * @throws {Error} "No recognised fields supplied" when `fields` contains no valid keys
 * Requirements: 2.2, 2.3
 */
async function updateProfile(fields) {
  // Filter to only recognised fields that are actually present in the payload
  const updates = RECOGNISED_FIELDS.filter(
    (key) => Object.prototype.hasOwnProperty.call(fields, key)
  );

  if (updates.length === 0) {
    const err = new Error('No recognised fields supplied');
    err.status = 400;
    throw err;
  }

  // Build parameterised SET clause: `field1 = ?, field2 = ?, ...`
  const setClauses = updates.map((key) => `\`${key}\` = ?`).join(', ');
  const values = updates.map((key) => {
    const val = fields[key];
    // Serialise JSON fields to strings for storage
    if (JSON_FIELDS.has(key) && val !== null && val !== undefined) {
      return typeof val === 'string' ? val : JSON.stringify(val);
    }
    // Normalize resume URL to absolute form
    if (key === 'resume') return normalizeMediaUrl(val);
    // Normalize photo URL to absolute form
    if (key === 'photo') return normalizeMediaUrl(val);
    return val;
  });

  // Append the WHERE id = 1 parameter
  values.push(1);

  await pool.query(
    `UPDATE profile SET ${setClauses} WHERE id = ?`,
    values
  );

  return getProfile();
}

module.exports = { getProfile, updateProfile };
