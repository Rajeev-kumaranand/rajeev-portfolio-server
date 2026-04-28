// src/utils/normalizeMediaUrl.js
// Shared utility for normalizing media URLs to absolute form.
// Requirements: 2.1, 2.4, 2.5, 2.6, 2.7

const BASE_URL = process.env.BASE_URL || 'http://localhost:3001';

/**
 * Normalize a media URL to an absolute URL.
 *
 * - If url already starts with "http://" or "https://" → return unchanged.
 * - If url is a relative path starting with "/" → prepend BASE_URL.
 * - Otherwise → return unchanged (defensive fallback for empty strings,
 *   non-strings, data URIs, etc.).
 *
 * @param {string} url - The URL or path to normalize
 * @returns {string} An absolute URL, or the original value if it does not
 *                   match the bug condition
 */
function normalizeMediaUrl(url) {
  if (typeof url !== 'string' || url === '') return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return `${BASE_URL}${url}`;
  return url;
}

module.exports = { normalizeMediaUrl };
