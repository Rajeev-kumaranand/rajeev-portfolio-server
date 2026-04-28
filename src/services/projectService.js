// src/services/projectService.js
const pool = require('../../database/db');
const { isStringArray } = require('../utils/validate');
const { normalizeMediaUrl } = require('../utils/normalizeMediaUrl');

// Fields stored as JSON in MySQL — must be JSON.stringify'd before INSERT/UPDATE
// and parsed back to arrays when reading.
const JSON_FIELDS = new Set(['tech', 'features']);

/**
 * Parse JSON fields on a project row returned from MySQL.
 * mysql2 may return JSON columns as strings depending on config/version.
 *
 * @param {object} row - Raw row from the database
 * @returns {object} Row with JSON fields parsed to arrays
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
 * List all projects ordered by sort_order ascending.
 * Optionally filter to featured projects only.
 *
 * @param {boolean} [featured] - If true, return only featured projects
 * @returns {Promise<object[]>} Array of project rows
 * Requirements: 3.1, 3.8
 */
async function listProjects(featured) {
  let sql = 'SELECT * FROM projects';
  const params = [];

  if (featured === true) {
    sql += ' WHERE featured = 1';
  }

  sql += ' ORDER BY sort_order ASC';

  const [rows] = await pool.query(sql, params);
  return rows.map(parseJsonFields);
}

/**
 * Get a single project by its string project_id column.
 *
 * @param {string} projectId - The string project_id (e.g. "marine-website")
 * @returns {Promise<object|null>} The project row or null if not found
 * Requirements: 3.2, 3.3
 */
async function getProjectById(projectId) {
  const [rows] = await pool.query(
    'SELECT * FROM projects WHERE project_id = ?',
    [projectId]
  );
  return rows.length > 0 ? parseJsonFields(rows[0]) : null;
}

/**
 * Create a new project record.
 *
 * @param {object} data - Project data
 * @param {string} data.project_id - Required unique string identifier
 * @param {string} data.title - Required project title
 * @param {string[]} data.tech - Required non-empty array of technology strings
 * @param {string} [data.description] - Optional description
 * @param {string} [data.long_description] - Optional long-form content
 * @param {string[]} [data.features] - Optional array of feature strings
 * @param {string} [data.live] - Optional live URL
 * @param {string} [data.github] - Optional GitHub URL
 * @param {string} [data.image] - Optional image URL
 * @param {string} [data.video] - Optional video URL
 * @param {boolean} [data.featured] - Optional featured flag
 * @param {number} [data.sort_order] - Optional sort order
 * @returns {Promise<object>} The newly created project row
 * @throws {Error} status 400 if tech is not a non-empty string array
 * Requirements: 3.4, 3.7
 */
async function createProject(data) {
  const { project_id, title, tech, description, long_description, features, live, github, image, video, featured, sort_order } = data;

  // Validate required tech field
  if (!isStringArray(tech)) {
    throw Object.assign(
      new Error('tech must be a non-empty array of strings'),
      { status: 400 }
    );
  }

  const [result] = await pool.query(
    `INSERT INTO projects
      (project_id, title, description, long_description, tech, features, live, github, image, video, featured, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      project_id,
      title,
      description ?? null,
      long_description ?? null,
      JSON.stringify(tech),
      features != null ? JSON.stringify(features) : null,
      live ?? null,
      github ?? null,
      image != null ? normalizeMediaUrl(image) : null,
      video != null ? normalizeMediaUrl(video) : null,
      featured ? 1 : 0,
      sort_order ?? 0,
    ]
  );

  // Return the newly created row by fetching via project_id
  return getProjectById(project_id);
}

/**
 * Update a project by its numeric id.
 * Only supplied fields are updated (dynamic SET clause).
 *
 * @param {number} id - Numeric primary key id
 * @param {object} data - Partial project payload
 * @returns {Promise<object>} The updated project row
 * @throws {Error} status 404 if no row was affected
 * @throws {Error} status 400 if tech is supplied but invalid
 * Requirements: 3.5, 3.7
 */
async function updateProject(id, data) {
  // Allowed updatable fields
  const ALLOWED_FIELDS = [
    'project_id',
    'title',
    'description',
    'long_description',
    'tech',
    'features',
    'live',
    'github',
    'image',
    'video',
    'featured',
    'sort_order',
  ];

  // Validate tech if supplied
  if (Object.prototype.hasOwnProperty.call(data, 'tech')) {
    if (!isStringArray(data.tech)) {
      throw Object.assign(
        new Error('tech must be a non-empty array of strings'),
        { status: 400 }
      );
    }
  }

  // Filter to only supplied, allowed fields
  const updates = ALLOWED_FIELDS.filter(
    (key) => Object.prototype.hasOwnProperty.call(data, key)
  );

  if (updates.length === 0) {
    const err = new Error('No recognised fields supplied');
    err.status = 400;
    throw err;
  }

  // Build parameterised SET clause
  const setClauses = updates.map((key) => `\`${key}\` = ?`).join(', ');
  const values = updates.map((key) => {
    const val = data[key];
    if (JSON_FIELDS.has(key) && val !== null && val !== undefined) {
      return typeof val === 'string' ? val : JSON.stringify(val);
    }
    if ((key === 'image' || key === 'video') && val != null) {
      return normalizeMediaUrl(val);
    }
    return val;
  });

  // Append the WHERE id = ? parameter
  values.push(id);

  const [result] = await pool.query(
    `UPDATE projects SET ${setClauses} WHERE id = ?`,
    values
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Project not found'), { status: 404 });
  }

  // Fetch and return the updated row — need to look up by numeric id
  const [rows] = await pool.query(
    'SELECT * FROM projects WHERE id = ?',
    [id]
  );
  return parseJsonFields(rows[0]);
}

/**
 * Delete a project by its numeric id.
 *
 * @param {number} id - Numeric primary key id
 * @returns {Promise<void>}
 * @throws {Error} status 404 if no row was affected
 * Requirements: 3.6
 */
async function deleteProject(id) {
  const [result] = await pool.query(
    'DELETE FROM projects WHERE id = ?',
    [id]
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Project not found'), { status: 404 });
  }
}

module.exports = {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
};
