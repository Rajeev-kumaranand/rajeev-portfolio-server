// src/services/projectMediaService.js
// Business logic for the project_media domain.
// All queries use parameterised ? placeholders via the mysql2 pool.
// Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6
const pool             = require('../../database/db');
const { isValidMediaType } = require('../utils/validate');
const { normalizeMediaUrl } = require('../utils/normalizeMediaUrl');

/**
 * Return all media items for a given work project, ordered by sort_order ASC.
 *
 * @param {number|string} workProjectId - Numeric id of the parent work project
 * @returns {Promise<object[]>}
 *
 * Requirements: 5.1
 */
async function listMedia(workProjectId) {
  const [rows] = await pool.query(
    'SELECT * FROM project_media WHERE work_project_id = ? ORDER BY sort_order ASC',
    [workProjectId]
  );
  return rows;
}

/**
 * Create a new media item linked to the given work project.
 * Throws { status: 404 } if the parent work project does not exist.
 * Throws { status: 400 } if data.type is not "image" or "video".
 *
 * @param {number|string} workProjectId - Numeric id of the parent work project
 * @param {object}        data          - { type, src, alt?, sort_order? }
 * @returns {Promise<object>} The newly created row
 *
 * Requirements: 5.2, 5.5, 5.6
 */
async function createMedia(workProjectId, data) {
  // Verify parent work project exists
  const [parentRows] = await pool.query(
    'SELECT id FROM work_projects WHERE id = ?',
    [workProjectId]
  );
  if (parentRows.length === 0) {
    const err = new Error('Work project not found');
    err.status = 404;
    throw err;
  }

  // Validate media type
  if (!isValidMediaType(data.type)) {
    const err = new Error('Invalid media type; must be "image" or "video"');
    err.status = 400;
    throw err;
  }

  const { type, src, alt = null, sort_order = 0 } = data;

  const [result] = await pool.query(
    'INSERT INTO project_media (work_project_id, type, src, alt, sort_order) VALUES (?, ?, ?, ?, ?)',
    [workProjectId, type, normalizeMediaUrl(src), alt, sort_order]
  );

  const [newRows] = await pool.query(
    'SELECT * FROM project_media WHERE id = ?',
    [result.insertId]
  );
  return newRows[0];
}

/**
 * Update an existing media item that belongs to the given work project.
 * Throws { status: 404 } if the media item does not exist or does not belong
 * to the specified work project.
 * Throws { status: 400 } if a new type value is invalid.
 *
 * @param {number|string} workProjectId - Numeric id of the parent work project
 * @param {number|string} mediaId       - Numeric id of the media item
 * @param {object}        data          - Partial update: { type?, src?, alt?, sort_order? }
 * @returns {Promise<object>} The updated row
 *
 * Requirements: 5.3, 5.5
 */
async function updateMedia(workProjectId, mediaId, data) {
  // Verify the media item exists and belongs to this work project
  const [existing] = await pool.query(
    'SELECT * FROM project_media WHERE id = ? AND work_project_id = ?',
    [mediaId, workProjectId]
  );
  if (existing.length === 0) {
    const err = new Error('Media item not found');
    err.status = 404;
    throw err;
  }

  // Validate type if supplied
  if (data.type !== undefined && !isValidMediaType(data.type)) {
    const err = new Error('Invalid media type; must be "image" or "video"');
    err.status = 400;
    throw err;
  }

  // Build dynamic SET clause from supplied fields
  const ALLOWED_FIELDS = ['type', 'src', 'alt', 'sort_order'];
  const setClauses = [];
  const values     = [];

  for (const field of ALLOWED_FIELDS) {
    if (data[field] !== undefined) {
      setClauses.push(`${field} = ?`);
      values.push(field === 'src' ? normalizeMediaUrl(data[field]) : data[field]);
    }
  }

  if (setClauses.length === 0) {
    // Nothing to update — return the existing row unchanged
    return existing[0];
  }

  values.push(mediaId, workProjectId);

  await pool.query(
    `UPDATE project_media SET ${setClauses.join(', ')} WHERE id = ? AND work_project_id = ?`,
    values
  );

  const [updatedRows] = await pool.query(
    'SELECT * FROM project_media WHERE id = ?',
    [mediaId]
  );
  return updatedRows[0];
}

/**
 * Delete a media item that belongs to the given work project.
 * Throws { status: 404 } if no matching row was deleted.
 *
 * @param {number|string} workProjectId - Numeric id of the parent work project
 * @param {number|string} mediaId       - Numeric id of the media item
 * @returns {Promise<void>}
 *
 * Requirements: 5.4
 */
async function deleteMedia(workProjectId, mediaId) {
  const [result] = await pool.query(
    'DELETE FROM project_media WHERE id = ? AND work_project_id = ?',
    [mediaId, workProjectId]
  );

  if (result.affectedRows === 0) {
    const err = new Error('Media item not found');
    err.status = 404;
    throw err;
  }
}

module.exports = {
  listMedia,
  createMedia,
  updateMedia,
  deleteMedia,
};
