// src/services/footerService.js
const deepmerge = require('deepmerge');
const pool = require('../../database/db');
const { normalizeMediaUrl } = require('../utils/normalizeMediaUrl');

/**
 * Get the footer content from the database.
 * Returns the parsed JSON content from the singleton row.
 *
 * @returns {Object} The footer content object
 * @throws {Error} When footer content is not found or JSON parsing fails
 *
 * Requirements: 13.5, 8.2
 */
async function getFooter() {
  const [rows] = await pool.query(
    'SELECT content FROM footer_content WHERE id = 1'
  );

  if (rows.length === 0) {
    throw new Error('Footer content not found');
  }

  const row = rows[0];
  
  // MySQL returns JSON columns as objects, but let's be safe
  if (typeof row.content === 'string') {
    return JSON.parse(row.content);
  }
  
  return row.content;
}

/**
 * Update the footer content with a partial update.
 * Fetches current content, deep-merges the partial update, writes back, and returns updated content.
 *
 * @param {Object} partial - Partial footer content object to merge
 * @returns {Object} The updated footer content object
 * @throws {Error} When footer content is not found or update fails
 *
 * Requirements: 13.6, 8.3
 */
async function updateFooter(partial) {
  // First, get the current content
  const currentContent = await getFooter();
  
  // Deep merge the partial update with current content
  const updatedContent = deepmerge(currentContent, partial);

  // Normalize resume_url inside the JSON blob if present
  if (updatedContent.resume_url != null) {
    updatedContent.resume_url = normalizeMediaUrl(updatedContent.resume_url);
  }

  // Write the updated content back to the database
  await pool.query(
    'UPDATE footer_content SET content = ? WHERE id = 1',
    [JSON.stringify(updatedContent)]
  );
  
  // Return the updated content
  return updatedContent;
}

module.exports = { getFooter, updateFooter };