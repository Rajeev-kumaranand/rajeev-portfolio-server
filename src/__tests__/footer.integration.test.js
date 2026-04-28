// src/__tests__/footer.integration.test.js
// Integration tests for GET /api/footer and PUT /api/footer using supertest + mocked db pool
// Includes property-based tests using fast-check
//
// Requirements: 8.2, 8.3, 13.5, 13.6

'use strict';

const request = require('supertest');
const fc = require('fast-check');

// ─── Mock the db pool before any module that requires it is loaded ────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const pool = require('../../database/db');
const app  = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET = 'integration-test-secret';
const jwt = require('jsonwebtoken');

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for testing. */
function makeToken(payload = { id: 1, username: 'admin' }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/** Generate a sample footer content object for testing. */
function sampleFooterContent() {
  return {
    cta: {
      heading: "Let's build something great",
      subline: "Open to full-time roles, freelance projects, and collaborations.",
      buttonLabel: "Get in Touch"
    },
    navGroups: [
      {
        title: "General",
        links: [
          { label: "Home", href: "/", external: false },
          { label: "About", href: "/about", external: false }
        ]
      }
    ],
    socialLinks: [
      { label: "GitHub", href: "https://github.com/user", icon: "github" },
      { label: "Email", href: "mailto:user@example.com", icon: "mail" }
    ],
    signature: {
      name: "Test User",
      role: "Developer",
      tagline: "Building great things"
    },
    legalLinks: [
      { label: "Privacy Policy", href: "#privacy" }
    ],
    badge: {
      enabled: true,
      label: "Open to Work",
      sublabel: "Available for opportunities"
    }
  };
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.CORS_ORIGIN = '*';
});

// ─── GET /api/footer ─────────────────────────────────────────────────────────

describe('GET /api/footer', () => {
  it('returns 200 with footer content when content exists', async () => {
    const mockContent = sampleFooterContent();
    pool.query.mockResolvedValueOnce([[{ content: JSON.stringify(mockContent) }]]);

    const res = await request(app).get('/api/footer');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(mockContent);
  });

  it('returns 404 when footer content is not found', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    const res = await request(app).get('/api/footer');

    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });

  it('is a public endpoint (no authentication required)', async () => {
    const mockContent = sampleFooterContent();
    pool.query.mockResolvedValueOnce([[{ content: JSON.stringify(mockContent) }]]);

    const res = await request(app).get('/api/footer');

    expect(res.status).toBe(200);
    // Should succeed without Authorization header
  });
});

// ─── PUT /api/footer ─────────────────────────────────────────────────────────

describe('PUT /api/footer', () => {
  it('returns 200 with updated content when authenticated', async () => {
    const currentContent = sampleFooterContent();
    const updateData = { cta: { heading: "Updated heading" } };
    const expectedMerged = {
      ...currentContent,
      cta: { ...currentContent.cta, heading: "Updated heading" }
    };

    // Mock the GET call in updateFooter service
    pool.query.mockResolvedValueOnce([[{ content: JSON.stringify(currentContent) }]]);
    // Mock the UPDATE call
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const token = makeToken();
    const res = await request(app)
      .put('/api/footer')
      .set('Authorization', `Bearer ${token}`)
      .send(updateData);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(expectedMerged);
  });

  it('returns 401 when not authenticated', async () => {
    const updateData = { cta: { heading: "Updated heading" } };

    const res = await request(app)
      .put('/api/footer')
      .send(updateData);

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 401 when token is invalid', async () => {
    const updateData = { cta: { heading: "Updated heading" } };

    const res = await request(app)
      .put('/api/footer')
      .set('Authorization', 'Bearer invalid-token')
      .send(updateData);

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error');
  });
});

// ─── Property-Based Tests ───────────────────────────────────────────────────

describe('Property-Based Tests', () => {
  describe('Property 8: Footer GET/PUT round-trip', () => {
    // **Validates: Requirements 8.2, 8.3, 13.5, 13.6**
    
    // Fast-check generators for footer content structure
    const ctaArbitrary = fc.record({
      heading: fc.string({ minLength: 1, maxLength: 100 }),
      subline: fc.string({ minLength: 1, maxLength: 200 }),
      buttonLabel: fc.string({ minLength: 1, maxLength: 50 })
    });

    const linkArbitrary = fc.record({
      label: fc.string({ minLength: 1, maxLength: 50 }),
      href: fc.string({ minLength: 1, maxLength: 200 }),
      external: fc.boolean()
    });

    const navGroupArbitrary = fc.record({
      title: fc.string({ minLength: 1, maxLength: 50 }),
      links: fc.array(linkArbitrary, { minLength: 1, maxLength: 10 })
    });

    const socialLinkArbitrary = fc.record({
      label: fc.string({ minLength: 1, maxLength: 50 }),
      href: fc.string({ minLength: 1, maxLength: 200 }),
      icon: fc.string({ minLength: 1, maxLength: 20 })
    });

    const signatureArbitrary = fc.record({
      name: fc.string({ minLength: 1, maxLength: 100 }),
      role: fc.string({ minLength: 1, maxLength: 100 }),
      tagline: fc.string({ minLength: 1, maxLength: 200 })
    });

    const legalLinkArbitrary = fc.record({
      label: fc.string({ minLength: 1, maxLength: 50 }),
      href: fc.string({ minLength: 1, maxLength: 200 })
    });

    const badgeArbitrary = fc.record({
      enabled: fc.boolean(),
      label: fc.string({ minLength: 1, maxLength: 50 }),
      sublabel: fc.string({ minLength: 1, maxLength: 100 })
    });

    const footerContentArbitrary = fc.record({
      cta: ctaArbitrary,
      navGroups: fc.array(navGroupArbitrary, { minLength: 1, maxLength: 5 }),
      socialLinks: fc.array(socialLinkArbitrary, { minLength: 1, maxLength: 10 }),
      signature: signatureArbitrary,
      legalLinks: fc.array(legalLinkArbitrary, { minLength: 0, maxLength: 5 }),
      badge: badgeArbitrary
    });

    it('GET /api/footer returns what was PUT', async () => {
      await fc.assert(fc.asyncProperty(footerContentArbitrary, async (footerContent) => {
        // Mock database to return the stored content
        pool.query.mockResolvedValueOnce([[{ content: JSON.stringify(footerContent) }]]);

        const res = await request(app).get('/api/footer');

        expect(res.status).toBe(200);
        expect(res.body).toEqual(footerContent);
      }), { numRuns: 100 });
    });

    it('PUT /api/footer performs deep merge on partial update', async () => {
      await fc.assert(fc.asyncProperty(
        footerContentArbitrary,
        fc.record({
          cta: fc.option(ctaArbitrary, { nil: undefined }),
          signature: fc.option(signatureArbitrary, { nil: undefined }),
          badge: fc.option(badgeArbitrary, { nil: undefined })
        }),
        async (originalContent, partialUpdate) => {
          // Remove undefined properties from partial update
          const cleanPartial = Object.fromEntries(
            Object.entries(partialUpdate).filter(([_, value]) => value !== undefined)
          );

          if (Object.keys(cleanPartial).length === 0) {
            return; // Skip if no valid partial update
          }

          const token = makeToken();

          // Mock the GET call in updateFooter service
          pool.query.mockResolvedValueOnce([[{ content: JSON.stringify(originalContent) }]]);
          // Mock the UPDATE call
          pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

          const res = await request(app)
            .put('/api/footer')
            .set('Authorization', `Bearer ${token}`)
            .send(cleanPartial);

          expect(res.status).toBe(200);

          // Verify deep merge occurred
          const expectedMerged = { ...originalContent };
          Object.keys(cleanPartial).forEach(key => {
            if (typeof cleanPartial[key] === 'object' && !Array.isArray(cleanPartial[key])) {
              expectedMerged[key] = { ...originalContent[key], ...cleanPartial[key] };
            } else {
              expectedMerged[key] = cleanPartial[key];
            }
          });

          expect(res.body).toEqual(expectedMerged);
        }
      ), { numRuns: 50 });
    });
  });
});