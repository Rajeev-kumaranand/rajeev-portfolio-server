// src/services/workProjectService.js
// All business logic for the Work Projects domain.
// Controllers never touch `db` directly — all SQL lives here.
const pool = require('../../database/db');
const { isValidContributionType } = require('../utils/validate');

// JSON columns that must be stringified on write and parsed on read
const JSON_FIELDS = new Set(['tech_stack']);

/**
 * Parse JSON fields on a work_projects row returned from MySQL.
 * mysql2 may return JSON columns as strings depending on config/version.
 *
 * @param {object} row - Raw row from the database
 * @returns {object} Row with JSON fields parsed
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
 * Attach media items to an array of work project rows.
 * Executes a single query for all media and groups them by work_project_id.
 *
 * @param {object[]} projects - Array of work_projects rows
 * @returns {Promise<object[]>} Projects with a `media` array attached
 */
async function attachMedia(projects) {
  if (projects.length === 0) return [];

  const ids = projects.map((p) => p.id);
  const placeholders = ids.map(() => '?').join(', ');
  const [mediaRows] = await pool.query(
    `SELECT * FROM project_media
     WHERE work_project_id IN (${placeholders})
     ORDER BY sort_order ASC`,
    ids
  );

  // Group media by work_project_id
  const mediaByProject = {};
  for (const row of mediaRows) {
    const pid = row.work_project_id;
    if (!mediaByProject[pid]) mediaByProject[pid] = [];
    mediaByProject[pid].push(row);
  }

  return projects.map((p) => ({
    ...p,
    media: mediaByProject[p.id] ?? [],
  }));
}

/**
 * List all work projects ordered by sort_order ascending, each with its
 * associated media items.
 *
 * @returns {Promise<object[]>} Array of work project rows with media
 * Requirements: 4.1
 */
async function listWorkProjects() {
  const [rows] = await pool.query(
    'SELECT * FROM work_projects ORDER BY sort_order ASC'
  );
  const projects = rows.map(parseJsonFields);
  return attachMedia(projects);
}

/**
 * Get a single work project by its slug, including all associated media.
 *
 * @param {string} slug - URL-safe slug identifier
 * @returns {Promise<object|null>} Work project row with media, or null if not found
 * Requirements: 4.2, 4.3
 */
async function getWorkProjectBySlug(slug) {
  const [rows] = await pool.query(
    'SELECT * FROM work_projects WHERE slug = ?',
    [slug]
  );
  if (rows.length === 0) return null;

  const project = parseJsonFields(rows[0]);
  const [withMedia] = await attachMedia([project]);
  return withMedia;
}

/**
 * Create a new work project record.
 *
 * @param {object} data - Work project data
 * @param {string} data.slug - Required unique URL-safe slug
 * @param {string} data.title - Required project title
 * @param {string} data.contribution_type - Required; must be a valid enum value
 * @param {string} [data.subheading] - Optional subheading
 * @param {string} [data.description] - Optional description
 * @param {string[]} [data.tech_stack] - Optional array of technology strings
 * @param {boolean} [data.featured] - Optional featured flag
 * @param {number} [data.sort_order] - Optional sort order
 * @returns {Promise<object>} The newly created work project row with media
 * @throws {Error} status 400 if contribution_type is invalid
 * @throws {Error} status 409 if slug already exists
 * Requirements: 4.4, 4.7, 4.8
 */
async function createWorkProject(data) {
  const {
    slug,
    title,
    subheading,
    description,
    long_description,
    contribution_type,
    tech_stack,
    featured,
    sort_order,
  } = data;

  // Validate contribution_type enum
  if (!isValidContributionType(contribution_type)) {
    throw Object.assign(
      new Error(
        'contribution_type must be one of: "Full Product", "Feature Contribution", "Worked On Module"'
      ),
      { status: 400 }
    );
  }

  // Check for duplicate slug
  const [existing] = await pool.query(
    'SELECT id FROM work_projects WHERE slug = ?',
    [slug]
  );
  if (existing.length > 0) {
    throw Object.assign(
      new Error(`A work project with slug "${slug}" already exists`),
      { status: 409 }
    );
  }

  const [result] = await pool.query(
    `INSERT INTO work_projects
      (slug, title, subheading, description, long_description, contribution_type, tech_stack, featured, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      title,
      subheading ?? null,
      description ?? null,
      long_description ?? null,
      contribution_type,
      tech_stack != null ? JSON.stringify(tech_stack) : null,
      featured ? 1 : 0,
      sort_order ?? 0,
    ]
  );

  return getWorkProjectBySlug(slug);
}

/**
 * Update a work project by its numeric id.
 * Only supplied fields are updated (dynamic SET clause).
 *
 * @param {number} id - Numeric primary key id
 * @param {object} data - Partial work project payload
 * @returns {Promise<object>} The updated work project row with media
 * @throws {Error} status 400 if contribution_type is supplied but invalid
 * @throws {Error} status 404 if no row was affected
 * @throws {Error} status 409 if the new slug conflicts with an existing record
 * Requirements: 4.5, 4.7, 4.8
 */
async function updateWorkProject(id, data) {
  const ALLOWED_FIELDS = [
    'slug',
    'title',
    'subheading',
    'description',
    'long_description',
    'contribution_type',
    'tech_stack',
    'featured',
    'sort_order',
  ];

  // Validate contribution_type if supplied
  if (Object.prototype.hasOwnProperty.call(data, 'contribution_type')) {
    if (!isValidContributionType(data.contribution_type)) {
      throw Object.assign(
        new Error(
          'contribution_type must be one of: "Full Product", "Feature Contribution", "Worked On Module"'
        ),
        { status: 400 }
      );
    }
  }

  // Check for duplicate slug if slug is being changed
  if (Object.prototype.hasOwnProperty.call(data, 'slug')) {
    const [existing] = await pool.query(
      'SELECT id FROM work_projects WHERE slug = ? AND id != ?',
      [data.slug, id]
    );
    if (existing.length > 0) {
      throw Object.assign(
        new Error(`A work project with slug "${data.slug}" already exists`),
        { status: 409 }
      );
    }
  }

  // Filter to only supplied, allowed fields
  const updates = ALLOWED_FIELDS.filter((key) =>
    Object.prototype.hasOwnProperty.call(data, key)
  );

  if (updates.length === 0) {
    throw Object.assign(new Error('No recognised fields supplied'), {
      status: 400,
    });
  }

  // Build parameterised SET clause
  const setClauses = updates.map((key) => `\`${key}\` = ?`).join(', ');
  const values = updates.map((key) => {
    const val = data[key];
    if (JSON_FIELDS.has(key) && val !== null && val !== undefined) {
      return typeof val === 'string' ? val : JSON.stringify(val);
    }
    return val;
  });

  values.push(id);

  const [result] = await pool.query(
    `UPDATE work_projects SET ${setClauses} WHERE id = ?`,
    values
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Work project not found'), { status: 404 });
  }

  // Fetch and return the updated row with media
  const [rows] = await pool.query(
    'SELECT * FROM work_projects WHERE id = ?',
    [id]
  );
  const project = parseJsonFields(rows[0]);
  const [withMedia] = await attachMedia([project]);
  return withMedia;
}

/**
 * Delete a work project by its numeric id.
 * Associated project_media rows are removed automatically via FK CASCADE.
 *
 * @param {number} id - Numeric primary key id
 * @returns {Promise<void>}
 * @throws {Error} status 404 if no row was affected
 * Requirements: 4.6
 */
async function deleteWorkProject(id) {
  const [result] = await pool.query(
    'DELETE FROM work_projects WHERE id = ?',
    [id]
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Work project not found'), { status: 404 });
  }
}

module.exports = {
  listWorkProjects,
  getWorkProjectBySlug,
  createWorkProject,
  updateWorkProject,
  deleteWorkProject,
};
