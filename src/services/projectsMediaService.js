// src/services/projectsMediaService.js
// Business logic for the projects_media domain (regular projects, not work projects).
// All queries use parameterised ? placeholders via the mysql2 pool.
const pool             = require('../../database/db');
const { isValidMediaType } = require('../utils/validate');
const { normalizeMediaUrl } = require('../utils/normalizeMediaUrl');

/**
 * Return all media items for a given project, ordered by sort_order ASC.
 *
 * @param {number|string} projectId - Numeric id of the parent project
 * @returns {Promise<object[]>}
 */
async function listMedia(projectId) {
  const [rows] = await pool.query(
    'SELECT * FROM projects_media WHERE project_id = ? ORDER BY sort_order ASC',
    [projectId]
  );
  return rows;
}

/**
 * Create a new media item linked to the given project.
 * Throws { status: 404 } if the parent project does not exist.
 * Throws { status: 400 } if data.type is not "image" or "video".
 *
 * @param {number|string} projectId - Numeric id of the parent project
 * @param {object}        data      - { type, src, alt?, sort_order? }
 * @returns {Promise<object>} The newly created row
 */
async function createMedia(projectId, data) {
  // Verify parent project exists
  const [parentRows] = await pool.query(
    'SELECT id FROM projects WHERE id = ?',
    [projectId]
  );
  if (parentRows.length === 0) {
    const err = new Error('Project not found');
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
    'INSERT INTO projects_media (project_id, type, src, alt, sort_order) VALUES (?, ?, ?, ?, ?)',
    [projectId, type, normalizeMediaUrl(src), alt, sort_order]
  );

  const [newRows] = await pool.query(
    'SELECT * FROM projects_media WHERE id = ?',
    [result.insertId]
  );
  return newRows[0];
}

/**
 * Update an existing media item that belongs to the given project.
 * Throws { status: 404 } if the media item does not exist or does not belong
 * to the specified project.
 * Throws { status: 400 } if a new type value is invalid.
 *
 * @param {number|string} projectId - Numeric id of the parent project
 * @param {number|string} mediaId   - Numeric id of the media item
 * @param {object}        data      - Partial update: { type?, src?, alt?, sort_order? }
 * @returns {Promise<object>} The updated row
 */
async function updateMedia(projectId, mediaId, data) {
  // Verify the media item exists and belongs to this project
  const [existing] = await pool.query(
    'SELECT * FROM projects_media WHERE id = ? AND project_id = ?',
    [mediaId, projectId]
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

  values.push(mediaId, projectId);

  await pool.query(
    `UPDATE projects_media SET ${setClauses.join(', ')} WHERE id = ? AND project_id = ?`,
    values
  );

  const [updatedRows] = await pool.query(
    'SELECT * FROM projects_media WHERE id = ?',
    [mediaId]
  );
  return updatedRows[0];
}

/**
 * Delete a media item that belongs to the given project.
 * Throws { status: 404 } if no matching row was deleted.
 *
 * @param {number|string} projectId - Numeric id of the parent project
 * @param {number|string} mediaId   - Numeric id of the media item
 * @returns {Promise<void>}
 */
async function deleteMedia(projectId, mediaId) {
  const [result] = await pool.query(
    'DELETE FROM projects_media WHERE id = ? AND project_id = ?',
    [mediaId, projectId]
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
