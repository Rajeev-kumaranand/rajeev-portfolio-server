// utils/validate.js
// Input validation helpers used across controllers/services

const VALID_CONTRIBUTION_TYPES = [
  'Full Product',
  'Feature Contribution',
  'Worked On Module',
];

const VALID_MEDIA_TYPES = ['image', 'video'];

/**
 * Returns true if val is a non-empty, non-whitespace-only string
 * whose length does not exceed maxLen.
 * Requirements 9.3, 9.5
 *
 * @param {*}      val    - Value to test
 * @param {number} maxLen - Maximum allowed character length
 * @returns {boolean}
 */
function isNonEmptyString(val, maxLen) {
  return (
    typeof val === 'string' &&
    val.trim().length > 0 &&
    val.length <= maxLen
  );
}

/**
 * Returns true if val is a syntactically valid email address.
 * Requirement 9.4
 *
 * @param {*} val - Value to test
 * @returns {boolean}
 */
function isValidEmail(val) {
  if (typeof val !== 'string') return false;
  // RFC 5322-inspired regex: requires local@domain.tld structure
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(val.trim());
}

/**
 * Returns true if val is a non-empty array where every element is a string.
 * Requirement 3.7
 *
 * @param {*} val - Value to test
 * @returns {boolean}
 */
function isStringArray(val) {
  return (
    Array.isArray(val) &&
    val.length > 0 &&
    val.every((item) => typeof item === 'string')
  );
}

/**
 * Returns true if val is one of the allowed contribution type strings.
 * Requirement 4.7
 *
 * @param {*} val - Value to test
 * @returns {boolean}
 */
function isValidContributionType(val) {
  return VALID_CONTRIBUTION_TYPES.includes(val);
}

/**
 * Returns true if val is one of the allowed media type strings.
 * Requirements 5.5, 8.5
 *
 * @param {*} val - Value to test
 * @returns {boolean}
 */
function isValidMediaType(val) {
  return VALID_MEDIA_TYPES.includes(val);
}

/**
 * Returns true if val is null/undefined OR if val is an array of strings
 * (the array may be empty).
 * Requirement 6.5
 *
 * @param {*} val - Value to test
 * @returns {boolean}
 */
function isValidHighlights(val) {
  if (val == null) return true; // null or undefined are both acceptable
  return (
    Array.isArray(val) &&
    val.every((item) => typeof item === 'string')
  );
}

module.exports = {
  isNonEmptyString,
  isValidEmail,
  isStringArray,
  isValidContributionType,
  isValidMediaType,
  isValidHighlights,
};
