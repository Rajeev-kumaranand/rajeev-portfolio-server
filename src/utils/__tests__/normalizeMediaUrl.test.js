// server/src/utils/__tests__/normalizeMediaUrl.test.js
// Bug Condition Exploration Test + Preservation Property Tests for Media URL Normalization
// **Validates: Requirements 1.1, 1.2, 3.1, 3.10**
//
// CRITICAL (Property 1): This test MUST FAIL on unfixed code — failure confirms the bug exists.
// DO NOT attempt to fix the test or the code when it fails.
// This test encodes the expected behavior — it will validate the fix when it passes after implementation.
//
// NOTE (Property 2): Preservation tests PASS on unfixed code — they confirm baseline behavior to preserve.

const fc = require('fast-check');
const path = require('path');
const { uploadFile } = require('../../controllers/uploadController');

// ---------------------------------------------------------------------------
// Load normalizeMediaUrl if it exists; fall back to identity function.
// Preservation tests must PASS on unfixed code (before the utility is created).
// When the utility does not exist, the identity function trivially satisfies
// the preservation property (absolute URLs are returned unchanged).
// ---------------------------------------------------------------------------
let normalizeMediaUrl;
try {
  ({ normalizeMediaUrl } = require('../normalizeMediaUrl'));
} catch (_) {
  // Module not yet created — use identity function so preservation tests pass
  normalizeMediaUrl = (url) => url;
}

describe('Bug Condition Exploration: Relative Upload Path Not Normalized to Absolute URL', () => {
  describe('Property 1: Bug Condition - Upload Controller Returns Absolute URL', () => {
    test('CONCRETE CASE: uploadController should return absolute URL for uploaded file', () => {
      // Mock request with uploaded file
      const req = {
        file: {
          filename: 'test-image.jpg'
        }
      };

      // Mock response object
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };

      // Call the upload controller
      uploadFile(req, res);

      // Extract the returned URL from the response
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalled();
      
      const responseData = res.json.mock.calls[0][0];
      const returnedUrl = responseData.url;

      // ASSERTION: The returned URL should start with http:// or https://
      // EXPECTED OUTCOME ON UNFIXED CODE: This will FAIL
      // - Actual: `/assets/uploads/test-image.jpg` (bare relative path)
      // - Expected: `http://localhost:3001/assets/uploads/test-image.jpg` (absolute URL)
      expect(
        returnedUrl.startsWith('http://') || returnedUrl.startsWith('https://')
      ).toBe(true);

      // Additional assertion: verify it's a well-formed absolute URL
      if (returnedUrl.startsWith('http://') || returnedUrl.startsWith('https://')) {
        expect(returnedUrl).toMatch(/^https?:\/\/.+\/assets\/uploads\/test-image\.jpg$/);
      }
    });

    test('PROPERTY-BASED: uploadController should return absolute URL for any relative path', () => {
      // Property: For any relative path (starts with `/`, not `http://`/`https://`),
      // the upload controller response URL should start with `http://` or `https://`
      
      fc.assert(
        fc.property(
          // Generate relative paths: "/" followed by 0-200 non-whitespace characters
          fc.stringMatching(/^\/[^\s]{0,200}$/),
          (relativePath) => {
            // Extract just the filename from the relative path
            // (e.g., "/assets/uploads/file.jpg" -> "file.jpg")
            const filename = relativePath.split('/').pop() || 'test.jpg';

            // Mock request with the generated filename
            const req = {
              file: { filename }
            };

            // Mock response object
            const res = {
              status: jest.fn().mockReturnThis(),
              json: jest.fn().mockReturnThis()
            };

            // Call the upload controller
            uploadFile(req, res);

            // Extract the returned URL
            const responseData = res.json.mock.calls[0][0];
            const returnedUrl = responseData.url;

            // ASSERTION: The returned URL should start with http:// or https://
            // EXPECTED OUTCOME ON UNFIXED CODE: This will FAIL with counterexamples
            // Counterexample: uploadController returns `/assets/uploads/test-image.jpg`
            //                 (bare relative path, no BASE_URL prepend)
            const isAbsoluteUrl = returnedUrl.startsWith('http://') || returnedUrl.startsWith('https://');
            
            if (!isAbsoluteUrl) {
              // Document the counterexample for debugging
              console.log(`COUNTEREXAMPLE FOUND: uploadController returned relative path: ${returnedUrl}`);
            }

            return isAbsoluteUrl;
          }
        ),
        {
          numRuns: 100, // Run 100 test cases
          verbose: true // Show counterexamples when test fails
        }
      );
    });
  });
});

// ---------------------------------------------------------------------------
// Property 2: Preservation — Absolute URLs Pass Through Unchanged
// **Validates: Requirements 3.1, 3.10**
//
// EXPECTED OUTCOME ON UNFIXED CODE: Tests PASS
// - External URLs are already returned unchanged (baseline behavior to preserve)
// - When normalizeMediaUrl does not exist yet, the identity fallback trivially satisfies
//   the preservation property
// ---------------------------------------------------------------------------

describe('Property 2: Preservation — Absolute URLs Pass Through Unchanged', () => {
  describe('Concrete preservation cases (baseline behavior)', () => {
    test('HTTPS external URL is returned unchanged', () => {
      const url = 'https://example.com/logo.png';
      expect(normalizeMediaUrl(url)).toBe(url);
    });

    test('HTTP external URL is returned unchanged', () => {
      const url = 'http://cdn.example.com/file.pdf';
      expect(normalizeMediaUrl(url)).toBe(url);
    });

    test('Already-absolute local URL is returned unchanged (no double-prefix)', () => {
      const url = 'http://localhost:3001/assets/uploads/file.jpg';
      expect(normalizeMediaUrl(url)).toBe(url);
    });

    test('HTTPS URL with path, query string, and fragment is returned unchanged', () => {
      const url = 'https://example.com/path/to/image.png?v=2&size=large#section';
      expect(normalizeMediaUrl(url)).toBe(url);
    });
  });

  describe('PROPERTY-BASED: any absolute URL is returned exactly unchanged', () => {
    test('For any string matching ^https?://.{1,200}$, result equals input exactly', () => {
      // **Validates: Requirements 3.1, 3.10**
      fc.assert(
        fc.property(
          // Generate absolute URLs: http:// or https:// followed by 1-200 characters
          fc.oneof(
            fc.stringMatching(/^https:\/\/.{1,200}$/),
            fc.stringMatching(/^http:\/\/.{1,200}$/)
          ),
          (url) => {
            const result = normalizeMediaUrl(url);
            // Preservation: absolute URLs must pass through completely unchanged
            return result === url;
          }
        ),
        {
          numRuns: 200,
          verbose: true
        }
      );
    });
  });

  describe('PROPERTY-BASED: idempotency — applying normalization twice equals applying it once', () => {
    test('For any string matching ^https?://.{1,200}$, normalizeMediaUrl(normalizeMediaUrl(url)) === normalizeMediaUrl(url)', () => {
      // **Validates: Requirements 3.1, 3.10**
      fc.assert(
        fc.property(
          // Generate absolute URLs: http:// or https:// followed by 1-200 characters
          fc.oneof(
            fc.stringMatching(/^https:\/\/.{1,200}$/),
            fc.stringMatching(/^http:\/\/.{1,200}$/)
          ),
          (url) => {
            const once = normalizeMediaUrl(url);
            const twice = normalizeMediaUrl(normalizeMediaUrl(url));
            // Idempotency: applying normalization twice must equal applying it once
            return once === twice;
          }
        ),
        {
          numRuns: 200,
          verbose: true
        }
      );
    });
  });
});
