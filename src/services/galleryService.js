// src/services/galleryService.js
// All business logic for the Gallery domain.
// Uses raw parameterised SQL via the mysql2/promise pool.
const pool = require('../../database/db');
const { isValidMediaType } = require('../utils/validate');
const { normalizeMediaUrl } = require('../utils/normalizeMediaUrl');

/**
 * List all gallery records ordered by sort_order ascending.
 *
 * @returns {Promise<object[]>} Array of gallery rows
 * Requirements: 8.1
 */
async function listGallery() {
  const [rows] = await pool.query(
    'SELECT * FROM gallery ORDER BY sort_order ASC'
  );
  return rows;
}

/**
 * Create a new gallery item.
 *
 * @param {object} data - Gallery item data
 * @param {string} data.type - Required media type: "image" or "video"
 * @param {string} data.src - Required source URL
 * @param {string} [data.alt] - Optional alt text
 * @param {string} [data.caption] - Optional caption
 * @param {number} [data.sort_order] - Optional sort order (default 0)
 * @returns {Promise<object>} The newly created gallery row
 * @throws {Error} status 400 if type is not "image" or "video"
 * Requirements: 8.2, 8.5, 8.6
 */
async function createGalleryItem(data) {
  const { type, src, alt, caption, sort_order } = data;

  // Validate media type
  if (!isValidMediaType(type)) {
    throw Object.assign(
      new Error('type must be one of "image" or "video"'),
      { status: 400 }
    );
  }

  const [result] = await pool.query(
    `INSERT INTO gallery (type, src, alt, caption, sort_order)
     VALUES (?, ?, ?, ?, ?)`,
    [
      type,
      normalizeMediaUrl(src),
      alt ?? null,
      caption ?? null,
      sort_order ?? 0,
    ]
  );

  // Fetch and return the newly created row
  const [rows] = await pool.query(
    'SELECT * FROM gallery WHERE id = ?',
    [result.insertId]
  );
  return rows[0];
}

/**
 * Update a gallery item by its numeric id.
 * Only supplied fields are updated (dynamic SET clause).
 *
 * @param {number} id - Numeric primary key id
 * @param {object} data - Partial gallery item payload
 * @returns {Promise<object>} The updated gallery row
 * @throws {Error} status 400 if no recognised fields supplied
 * @throws {Error} status 400 if type is provided but invalid
 * @throws {Error} status 404 if no row was affected
 * Requirements: 8.3, 8.5, 8.6
 */
async function updateGalleryItem(id, data) {
  const ALLOWED_FIELDS = ['type', 'src', 'alt', 'caption', 'sort_order'];

  // Validate type if supplied
  if (Object.prototype.hasOwnProperty.call(data, 'type')) {
    if (!isValidMediaType(data.type)) {
      throw Object.assign(
        new Error('type must be one of "image" or "video"'),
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
    const val = data[key];
    if (key === 'src') return normalizeMediaUrl(val);
    return val;
  });

  // Append the WHERE id = ? parameter
  values.push(id);

  const [result] = await pool.query(
    `UPDATE gallery SET ${setClauses} WHERE id = ?`,
    values
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Gallery item not found'), { status: 404 });
  }

  // Fetch and return the updated row
  const [rows] = await pool.query(
    'SELECT * FROM gallery WHERE id = ?',
    [id]
  );
  return rows[0];
}

/**
 * Delete a gallery item by its numeric id.
 *
 * @param {number} id - Numeric primary key id
 * @returns {Promise<void>}
 * @throws {Error} status 404 if no row was affected
 * Requirements: 8.4, 8.6
 */
async function deleteGalleryItem(id) {
  const [result] = await pool.query(
    'DELETE FROM gallery WHERE id = ?',
    [id]
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Gallery item not found'), { status: 404 });
  }
}

module.exports = {
  listGallery,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem,
};
