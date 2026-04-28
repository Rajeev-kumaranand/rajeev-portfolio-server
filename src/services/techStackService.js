// src/services/techStackService.js
// Business logic for the TechStack domain.
// Two tables: tech_stack_groups (categories) and tech_stack_items (entries).
// All queries use parameterised ? placeholders via the mysql2/promise pool.
// Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8
const pool = require('../../database/db');

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Fetch a single group row by id.
 * Returns null if not found.
 *
 * @param {number} groupId
 * @returns {Promise<object|null>}
 */
async function _findGroup(groupId) {
  const [rows] = await pool.query(
    'SELECT * FROM tech_stack_groups WHERE id = ?',
    [groupId]
  );
  return rows[0] ?? null;
}

/**
 * Fetch a single item row by id, optionally scoped to a group.
 * Returns null if not found.
 *
 * @param {number} itemId
 * @param {number} [groupId] - When provided, also checks group_id = groupId
 * @returns {Promise<object|null>}
 */
async function _findItem(itemId, groupId) {
  if (groupId != null) {
    const [rows] = await pool.query(
      'SELECT * FROM tech_stack_items WHERE id = ? AND group_id = ?',
      [itemId, groupId]
    );
    return rows[0] ?? null;
  }
  const [rows] = await pool.query(
    'SELECT * FROM tech_stack_items WHERE id = ?',
    [itemId]
  );
  return rows[0] ?? null;
}

// ---------------------------------------------------------------------------
// Group operations
// ---------------------------------------------------------------------------

/**
 * List all tech stack groups ordered by sort_order ASC, each with its items
 * ordered by sort_order ASC.
 *
 * @returns {Promise<object[]>} Array of group objects, each with an `items` array
 * Requirements: 7.1
 */
async function listGroups() {
  const [groups] = await pool.query(
    'SELECT * FROM tech_stack_groups ORDER BY sort_order ASC'
  );

  if (groups.length === 0) return [];

  const groupIds = groups.map((g) => g.id);

  // Fetch all items for these groups in one query
  const [items] = await pool.query(
    `SELECT * FROM tech_stack_items WHERE group_id IN (?) ORDER BY sort_order ASC`,
    [groupIds]
  );

  // Map items onto their parent groups
  const itemsByGroup = {};
  for (const item of items) {
    if (!itemsByGroup[item.group_id]) {
      itemsByGroup[item.group_id] = [];
    }
    itemsByGroup[item.group_id].push(item);
  }

  return groups.map((group) => ({
    ...group,
    items: itemsByGroup[group.id] ?? [],
  }));
}

/**
 * Create a new tech stack group.
 *
 * @param {object} data
 * @param {string} data.category   - Required category name
 * @param {number} [data.sort_order] - Optional sort order (default 0)
 * @returns {Promise<object>} The newly created group (without items array)
 * Requirements: 7.2
 */
async function createGroup(data) {
  const { category, sort_order = 0 } = data;

  const [result] = await pool.query(
    'INSERT INTO tech_stack_groups (category, sort_order) VALUES (?, ?)',
    [category, sort_order]
  );

  const [rows] = await pool.query(
    'SELECT * FROM tech_stack_groups WHERE id = ?',
    [result.insertId]
  );
  return { ...rows[0], items: [] };
}

/**
 * Update a tech stack group's category name and/or sort_order.
 * Throws { status: 400 } if no recognised fields are supplied.
 * Throws { status: 404 } if the group does not exist.
 *
 * @param {number} groupId
 * @param {object} data - Partial: { category?, sort_order? }
 * @returns {Promise<object>} The updated group row (without items array)
 * Requirements: 7.3, 7.8
 */
async function updateGroup(groupId, data) {
  const ALLOWED_FIELDS = ['category', 'sort_order'];

  const updates = ALLOWED_FIELDS.filter(
    (key) => Object.prototype.hasOwnProperty.call(data, key)
  );

  if (updates.length === 0) {
    throw Object.assign(
      new Error('No recognised fields supplied'),
      { status: 400 }
    );
  }

  // Verify group exists
  const existing = await _findGroup(groupId);
  if (!existing) {
    throw Object.assign(new Error('Tech stack group not found'), { status: 404 });
  }

  const setClauses = updates.map((key) => `\`${key}\` = ?`).join(', ');
  const values = [...updates.map((key) => data[key]), groupId];

  await pool.query(
    `UPDATE tech_stack_groups SET ${setClauses} WHERE id = ?`,
    values
  );

  const [rows] = await pool.query(
    'SELECT * FROM tech_stack_groups WHERE id = ?',
    [groupId]
  );
  return rows[0];
}

/**
 * Delete a tech stack group and all its items (FK CASCADE handles items).
 * Throws { status: 404 } if the group does not exist.
 *
 * @param {number} groupId
 * @returns {Promise<void>}
 * Requirements: 7.4, 7.8
 */
async function deleteGroup(groupId) {
  const [result] = await pool.query(
    'DELETE FROM tech_stack_groups WHERE id = ?',
    [groupId]
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Tech stack group not found'), { status: 404 });
  }
}

// ---------------------------------------------------------------------------
// Item operations
// ---------------------------------------------------------------------------

/**
 * Create a new tech stack item linked to the given group.
 * Throws { status: 404 } if the parent group does not exist.
 *
 * @param {number} groupId
 * @param {object} data
 * @param {string} data.label       - Required item label
 * @param {string} [data.icon]      - Optional icon identifier string
 * @param {number} [data.sort_order] - Optional sort order (default 0)
 * @returns {Promise<object>} The newly created item row
 * Requirements: 7.5, 7.8
 */
async function createItem(groupId, data) {
  // Verify parent group exists
  const group = await _findGroup(groupId);
  if (!group) {
    throw Object.assign(new Error('Tech stack group not found'), { status: 404 });
  }

  const { label, icon = null, sort_order = 0 } = data;

  const [result] = await pool.query(
    'INSERT INTO tech_stack_items (group_id, label, icon, sort_order) VALUES (?, ?, ?, ?)',
    [groupId, label, icon, sort_order]
  );

  const [rows] = await pool.query(
    'SELECT * FROM tech_stack_items WHERE id = ?',
    [result.insertId]
  );
  return rows[0];
}

/**
 * Update a tech stack item that belongs to the given group.
 * Throws { status: 404 } if the group or item does not exist (or item doesn't
 * belong to the group).
 * Throws { status: 400 } if no recognised fields are supplied.
 *
 * @param {number} groupId
 * @param {number} itemId
 * @param {object} data - Partial: { label?, icon?, sort_order? }
 * @returns {Promise<object>} The updated item row
 * Requirements: 7.6, 7.8
 */
async function updateItem(groupId, itemId, data) {
  // Verify parent group exists
  const group = await _findGroup(groupId);
  if (!group) {
    throw Object.assign(new Error('Tech stack group not found'), { status: 404 });
  }

  // Verify item exists and belongs to this group
  const existing = await _findItem(itemId, groupId);
  if (!existing) {
    throw Object.assign(new Error('Tech stack item not found'), { status: 404 });
  }

  const ALLOWED_FIELDS = ['label', 'icon', 'sort_order'];

  const updates = ALLOWED_FIELDS.filter(
    (key) => Object.prototype.hasOwnProperty.call(data, key)
  );

  if (updates.length === 0) {
    throw Object.assign(
      new Error('No recognised fields supplied'),
      { status: 400 }
    );
  }

  const setClauses = updates.map((key) => `\`${key}\` = ?`).join(', ');
  const values = [...updates.map((key) => data[key]), itemId, groupId];

  await pool.query(
    `UPDATE tech_stack_items SET ${setClauses} WHERE id = ? AND group_id = ?`,
    values
  );

  const [rows] = await pool.query(
    'SELECT * FROM tech_stack_items WHERE id = ?',
    [itemId]
  );
  return rows[0];
}

/**
 * Delete a tech stack item that belongs to the given group.
 * Throws { status: 404 } if the group or item does not exist (or item doesn't
 * belong to the group).
 *
 * @param {number} groupId
 * @param {number} itemId
 * @returns {Promise<void>}
 * Requirements: 7.7, 7.8
 */
async function deleteItem(groupId, itemId) {
  // Verify parent group exists first for a precise 404 message
  const group = await _findGroup(groupId);
  if (!group) {
    throw Object.assign(new Error('Tech stack group not found'), { status: 404 });
  }

  const [result] = await pool.query(
    'DELETE FROM tech_stack_items WHERE id = ? AND group_id = ?',
    [itemId, groupId]
  );

  if (result.affectedRows === 0) {
    throw Object.assign(new Error('Tech stack item not found'), { status: 404 });
  }
}

module.exports = {
  listGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  createItem,
  updateItem,
  deleteItem,
};
