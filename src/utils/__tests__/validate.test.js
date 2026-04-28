// src/utils/__tests__/validate.test.js
// Unit tests for all six helpers in utils/validate.js
// Covers valid inputs, invalid inputs, boundary values, and wrong types.

'use strict';

const {
  isNonEmptyString,
  isValidEmail,
  isStringArray,
  isValidContributionType,
  isValidMediaType,
  isValidHighlights,
} = require('../validate');

// ─── isNonEmptyString ────────────────────────────────────────────────────────

describe('isNonEmptyString(val, maxLen)', () => {
  // ── valid inputs ──────────────────────────────────────────────────────────
  it('returns true for a normal string within maxLen', () => {
    expect(isNonEmptyString('hello', 100)).toBe(true);
  });

  it('returns true for a string exactly at maxLen', () => {
    const str = 'a'.repeat(100);
    expect(isNonEmptyString(str, 100)).toBe(true);
  });

  it('returns true for a single character', () => {
    expect(isNonEmptyString('x', 1)).toBe(true);
  });

  it('returns true for a string with leading/trailing spaces that has non-space content', () => {
    expect(isNonEmptyString('  hello  ', 100)).toBe(true);
  });

  // ── boundary: empty / whitespace ─────────────────────────────────────────
  it('returns false for an empty string', () => {
    expect(isNonEmptyString('', 100)).toBe(false);
  });

  it('returns false for a whitespace-only string', () => {
    expect(isNonEmptyString('   ', 100)).toBe(false);
  });

  it('returns false for a tab-only string', () => {
    expect(isNonEmptyString('\t\n', 100)).toBe(false);
  });

  // ── boundary: exceeds maxLen ──────────────────────────────────────────────
  it('returns false for a string one character over maxLen', () => {
    const str = 'a'.repeat(101);
    expect(isNonEmptyString(str, 100)).toBe(false);
  });

  it('returns false for a string far over maxLen', () => {
    const str = 'a'.repeat(2001);
    expect(isNonEmptyString(str, 2000)).toBe(false);
  });

  // ── wrong types ───────────────────────────────────────────────────────────
  it('returns false for null', () => {
    expect(isNonEmptyString(null, 100)).toBe(false);
  });

  it('returns false for undefined', () => {
    expect(isNonEmptyString(undefined, 100)).toBe(false);
  });

  it('returns false for a number', () => {
    expect(isNonEmptyString(42, 100)).toBe(false);
  });

  it('returns false for an array', () => {
    expect(isNonEmptyString(['hello'], 100)).toBe(false);
  });

  it('returns false for an object', () => {
    expect(isNonEmptyString({ val: 'hello' }, 100)).toBe(false);
  });

  it('returns false for a boolean', () => {
    expect(isNonEmptyString(true, 100)).toBe(false);
  });
});

// ─── isValidEmail ────────────────────────────────────────────────────────────

describe('isValidEmail(val)', () => {
  // ── valid inputs ──────────────────────────────────────────────────────────
  it('returns true for a standard email', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
  });

  it('returns true for an email with subdomain', () => {
    expect(isValidEmail('user@mail.example.co.uk')).toBe(true);
  });

  it('returns true for an email with plus addressing', () => {
    expect(isValidEmail('user+tag@example.com')).toBe(true);
  });

  it('returns true for an email with dots in local part', () => {
    expect(isValidEmail('first.last@example.com')).toBe(true);
  });

  it('returns true for an email with numbers', () => {
    expect(isValidEmail('user123@domain456.org')).toBe(true);
  });

  // ── invalid: missing @ ────────────────────────────────────────────────────
  it('returns false for a string with no @ symbol', () => {
    expect(isValidEmail('userexample.com')).toBe(false);
  });

  // ── invalid: missing domain ───────────────────────────────────────────────
  it('returns false for a string with @ but no domain', () => {
    expect(isValidEmail('user@')).toBe(false);
  });

  it('returns false for a string with @ but no TLD', () => {
    expect(isValidEmail('user@domain')).toBe(false);
  });

  // ── invalid: missing local part ───────────────────────────────────────────
  it('returns false for a string starting with @', () => {
    expect(isValidEmail('@example.com')).toBe(false);
  });

  // ── invalid: spaces ───────────────────────────────────────────────────────
  it('returns false for an email with spaces', () => {
    expect(isValidEmail('user @example.com')).toBe(false);
  });

  // ── invalid: empty string ─────────────────────────────────────────────────
  it('returns false for an empty string', () => {
    expect(isValidEmail('')).toBe(false);
  });

  // ── wrong types ───────────────────────────────────────────────────────────
  it('returns false for null', () => {
    expect(isValidEmail(null)).toBe(false);
  });

  it('returns false for undefined', () => {
    expect(isValidEmail(undefined)).toBe(false);
  });

  it('returns false for a number', () => {
    expect(isValidEmail(123)).toBe(false);
  });

  it('returns false for an object', () => {
    expect(isValidEmail({ email: 'a@b.com' })).toBe(false);
  });
});

// ─── isStringArray ───────────────────────────────────────────────────────────

describe('isStringArray(val)', () => {
  // ── valid inputs ──────────────────────────────────────────────────────────
  it('returns true for a non-empty array of strings', () => {
    expect(isStringArray(['React', 'Node.js'])).toBe(true);
  });

  it('returns true for a single-element string array', () => {
    expect(isStringArray(['TypeScript'])).toBe(true);
  });

  it('returns true for an array with empty strings (strings are still strings)', () => {
    expect(isStringArray(['', 'hello'])).toBe(true);
  });

  // ── invalid: empty array ──────────────────────────────────────────────────
  it('returns false for an empty array', () => {
    expect(isStringArray([])).toBe(false);
  });

  // ── invalid: mixed types ──────────────────────────────────────────────────
  it('returns false for an array containing a number', () => {
    expect(isStringArray(['React', 42])).toBe(false);
  });

  it('returns false for an array containing null', () => {
    expect(isStringArray(['React', null])).toBe(false);
  });

  it('returns false for an array containing an object', () => {
    expect(isStringArray([{ name: 'React' }])).toBe(false);
  });

  it('returns false for an array of numbers', () => {
    expect(isStringArray([1, 2, 3])).toBe(false);
  });

  // ── wrong types ───────────────────────────────────────────────────────────
  it('returns false for null', () => {
    expect(isStringArray(null)).toBe(false);
  });

  it('returns false for undefined', () => {
    expect(isStringArray(undefined)).toBe(false);
  });

  it('returns false for a plain string', () => {
    expect(isStringArray('React')).toBe(false);
  });

  it('returns false for a number', () => {
    expect(isStringArray(42)).toBe(false);
  });

  it('returns false for an object', () => {
    expect(isStringArray({ 0: 'React' })).toBe(false);
  });
});

// ─── isValidContributionType ─────────────────────────────────────────────────

describe('isValidContributionType(val)', () => {
  // ── valid inputs ──────────────────────────────────────────────────────────
  it('returns true for "Full Product"', () => {
    expect(isValidContributionType('Full Product')).toBe(true);
  });

  it('returns true for "Feature Contribution"', () => {
    expect(isValidContributionType('Feature Contribution')).toBe(true);
  });

  it('returns true for "Worked On Module"', () => {
    expect(isValidContributionType('Worked On Module')).toBe(true);
  });

  // ── invalid: wrong casing ─────────────────────────────────────────────────
  it('returns false for lowercase "full product"', () => {
    expect(isValidContributionType('full product')).toBe(false);
  });

  it('returns false for uppercase "FULL PRODUCT"', () => {
    expect(isValidContributionType('FULL PRODUCT')).toBe(false);
  });

  it('returns false for mixed-case "Full product"', () => {
    expect(isValidContributionType('Full product')).toBe(false);
  });

  // ── invalid: arbitrary strings ────────────────────────────────────────────
  it('returns false for an arbitrary string', () => {
    expect(isValidContributionType('Lead Developer')).toBe(false);
  });

  it('returns false for an empty string', () => {
    expect(isValidContributionType('')).toBe(false);
  });

  it('returns false for a string with extra whitespace', () => {
    expect(isValidContributionType(' Full Product ')).toBe(false);
  });

  // ── wrong types ───────────────────────────────────────────────────────────
  it('returns false for null', () => {
    expect(isValidContributionType(null)).toBe(false);
  });

  it('returns false for undefined', () => {
    expect(isValidContributionType(undefined)).toBe(false);
  });

  it('returns false for a number', () => {
    expect(isValidContributionType(1)).toBe(false);
  });

  it('returns false for an array', () => {
    expect(isValidContributionType(['Full Product'])).toBe(false);
  });
});

// ─── isValidMediaType ────────────────────────────────────────────────────────

describe('isValidMediaType(val)', () => {
  // ── valid inputs ──────────────────────────────────────────────────────────
  it('returns true for "image"', () => {
    expect(isValidMediaType('image')).toBe(true);
  });

  it('returns true for "video"', () => {
    expect(isValidMediaType('video')).toBe(true);
  });

  // ── invalid: wrong casing ─────────────────────────────────────────────────
  it('returns false for "Image" (capital I)', () => {
    expect(isValidMediaType('Image')).toBe(false);
  });

  it('returns false for "VIDEO" (all caps)', () => {
    expect(isValidMediaType('VIDEO')).toBe(false);
  });

  // ── invalid: other strings ────────────────────────────────────────────────
  it('returns false for "audio"', () => {
    expect(isValidMediaType('audio')).toBe(false);
  });

  it('returns false for "gif"', () => {
    expect(isValidMediaType('gif')).toBe(false);
  });

  it('returns false for an empty string', () => {
    expect(isValidMediaType('')).toBe(false);
  });

  // ── wrong types ───────────────────────────────────────────────────────────
  it('returns false for null', () => {
    expect(isValidMediaType(null)).toBe(false);
  });

  it('returns false for undefined', () => {
    expect(isValidMediaType(undefined)).toBe(false);
  });

  it('returns false for a number', () => {
    expect(isValidMediaType(0)).toBe(false);
  });

  it('returns false for an array', () => {
    expect(isValidMediaType(['image'])).toBe(false);
  });

  it('returns false for an object', () => {
    expect(isValidMediaType({ type: 'image' })).toBe(false);
  });
});

// ─── isValidHighlights ───────────────────────────────────────────────────────

describe('isValidHighlights(val)', () => {
  // ── valid: null / undefined (optional field) ──────────────────────────────
  it('returns true for null (field not provided)', () => {
    expect(isValidHighlights(null)).toBe(true);
  });

  it('returns true for undefined (field not provided)', () => {
    expect(isValidHighlights(undefined)).toBe(true);
  });

  // ── valid: array of strings ───────────────────────────────────────────────
  it('returns true for a non-empty array of strings', () => {
    expect(isValidHighlights(['Built REST API', 'Reduced latency by 30%'])).toBe(true);
  });

  it('returns true for an empty array (allowed — no items)', () => {
    expect(isValidHighlights([])).toBe(true);
  });

  it('returns true for a single-element string array', () => {
    expect(isValidHighlights(['Shipped feature X'])).toBe(true);
  });

  // ── invalid: array with non-strings ──────────────────────────────────────
  it('returns false for an array of numbers', () => {
    expect(isValidHighlights([1, 2, 3])).toBe(false);
  });

  it('returns false for an array containing null', () => {
    expect(isValidHighlights([null])).toBe(false);
  });

  it('returns false for an array containing an object', () => {
    expect(isValidHighlights([{ text: 'highlight' }])).toBe(false);
  });

  it('returns false for a mixed array of strings and numbers', () => {
    expect(isValidHighlights(['good', 42])).toBe(false);
  });

  // ── invalid: wrong types (not null/undefined and not an array) ────────────
  it('returns false for a plain string', () => {
    expect(isValidHighlights('Built REST API')).toBe(false);
  });

  it('returns false for a number', () => {
    expect(isValidHighlights(42)).toBe(false);
  });

  it('returns false for a boolean', () => {
    expect(isValidHighlights(true)).toBe(false);
  });

  it('returns false for a plain object', () => {
    expect(isValidHighlights({ 0: 'highlight' })).toBe(false);
  });
});
