// src/__tests__/healthAndAssets.integration.test.js
// Integration tests for:
//   - GET /api/health                    (Requirement 12.1)
//   - Static asset serving at /assets/  (Requirements 10.1–10.6)
//
// Uses supertest against the Express app.
// No DB interaction — the health endpoint and static middleware need no DB.
// Fixture asset files are written to server/public/assets/ before the suite
// and cleaned up afterwards so the tests are fully self-contained.

'use strict';

const request = require('supertest');
const fs      = require('fs');
const path    = require('path');

// ─── Mock the db pool so app.js can be required without a real DB ─────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const app = require('../app');

// ─── Fixture paths ────────────────────────────────────────────────────────────

const ASSETS_ROOT   = path.join(__dirname, '..', '..', 'public', 'assets');
const FIXTURE_IMAGE = path.join(ASSETS_ROOT, 'images', 'test-fixture.png');
const FIXTURE_PDF   = path.join(ASSETS_ROOT, 'resume',  'test-fixture.pdf');
const FIXTURE_VIDEO = path.join(ASSETS_ROOT, 'videos',  'test-fixture.mp4');

// Minimal valid PNG header (8-byte PNG signature + IHDR chunk stub).
// Enough for express.static to serve with the correct Content-Type.
const MINIMAL_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
  0x00, 0x00, 0x00, 0x0d,                           // IHDR length
  0x49, 0x48, 0x44, 0x52,                           // "IHDR"
]);

// Minimal PDF header — enough for the mime-type to resolve to application/pdf.
const MINIMAL_PDF = Buffer.from('%PDF-1.4\n%%EOF\n');

// Minimal MP4 — ftyp box stub so the extension drives Content-Type.
const MINIMAL_MP4 = Buffer.from([
  0x00, 0x00, 0x00, 0x08, // box size
  0x66, 0x74, 0x79, 0x70, // "ftyp"
]);

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeAll(() => {
  // Ensure subdirectories exist (they should from task 1 scaffolding, but be safe).
  fs.mkdirSync(path.join(ASSETS_ROOT, 'images'), { recursive: true });
  fs.mkdirSync(path.join(ASSETS_ROOT, 'resume'), { recursive: true });
  fs.mkdirSync(path.join(ASSETS_ROOT, 'videos'), { recursive: true });

  fs.writeFileSync(FIXTURE_IMAGE, MINIMAL_PNG);
  fs.writeFileSync(FIXTURE_PDF,   MINIMAL_PDF);
  fs.writeFileSync(FIXTURE_VIDEO, MINIMAL_MP4);
});

afterAll(() => {
  // Remove only the fixture files we created; leave .gitkeep files intact.
  for (const f of [FIXTURE_IMAGE, FIXTURE_PDF, FIXTURE_VIDEO]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
});

beforeEach(() => {
  process.env.CORS_ORIGIN = '*';
});

// ─── GET /api/health ──────────────────────────────────────────────────────────
// Requirement 12.1

describe('GET /api/health', () => {
  it('returns HTTP 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  it('returns { status: "ok", timestamp: <ISO8601 string> }', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('timestamp');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('timestamp is a valid ISO 8601 date string', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    const parsed = new Date(res.body.timestamp);
    // new Date() on an invalid string produces NaN for getTime()
    expect(Number.isNaN(parsed.getTime())).toBe(false);
    // ISO 8601 strings produced by toISOString() always end with 'Z'
    expect(res.body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('timestamp is close to the current time (within 5 seconds)', async () => {
    const before = Date.now();
    const res    = await request(app).get('/api/health');
    const after  = Date.now();

    expect(res.status).toBe(200);
    const ts = new Date(res.body.timestamp).getTime();
    expect(ts).toBeGreaterThanOrEqual(before - 1000); // allow 1 s clock skew
    expect(ts).toBeLessThanOrEqual(after + 1000);
  });

  it('response body has exactly the keys { status, timestamp }', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(['status', 'timestamp']);
  });

  it('is a public route — no Authorization header required', async () => {
    // Deliberately no .set('Authorization', ...) call
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  it('returns Content-Type: application/json', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });
});

// ─── Static asset serving ─────────────────────────────────────────────────────
// Requirements 10.1–10.6

describe('Static asset serving — /assets/', () => {
  // ── Images (Requirement 10.2) ───────────────────────────────────────────────

  describe('/assets/images/:filename', () => {
    it('returns HTTP 200 for a known image file', async () => {
      const res = await request(app).get('/assets/images/test-fixture.png');
      expect(res.status).toBe(200);
    });

    it('returns Content-Type: image/png for a .png file', async () => {
      const res = await request(app).get('/assets/images/test-fixture.png');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/image\/png/);
    });

    it('returns Cache-Control header with at least 1-day max-age — Requirement 10.6', async () => {
      const res = await request(app).get('/assets/images/test-fixture.png');
      expect(res.status).toBe(200);

      const cacheControl = res.headers['cache-control'];
      expect(cacheControl).toBeDefined();

      // Extract max-age value and assert it is >= 86400 (1 day in seconds)
      const match = cacheControl.match(/max-age=(\d+)/);
      expect(match).not.toBeNull();
      const maxAge = parseInt(match[1], 10);
      expect(maxAge).toBeGreaterThanOrEqual(86400);
    });
  });

  // ── Resume / PDF (Requirement 10.4) ────────────────────────────────────────

  describe('/assets/resume/:filename', () => {
    it('returns HTTP 200 for a known PDF file', async () => {
      const res = await request(app).get('/assets/resume/test-fixture.pdf');
      expect(res.status).toBe(200);
    });

    it('returns Content-Type: application/pdf for a .pdf file', async () => {
      const res = await request(app).get('/assets/resume/test-fixture.pdf');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/application\/pdf/);
    });

    it('returns Cache-Control header with at least 1-day max-age — Requirement 10.6', async () => {
      const res = await request(app).get('/assets/resume/test-fixture.pdf');
      expect(res.status).toBe(200);

      const cacheControl = res.headers['cache-control'];
      expect(cacheControl).toBeDefined();

      const match = cacheControl.match(/max-age=(\d+)/);
      expect(match).not.toBeNull();
      const maxAge = parseInt(match[1], 10);
      expect(maxAge).toBeGreaterThanOrEqual(86400);
    });
  });

  // ── Videos (Requirement 10.3) ───────────────────────────────────────────────

  describe('/assets/videos/:filename', () => {
    it('returns HTTP 200 for a known video file', async () => {
      const res = await request(app).get('/assets/videos/test-fixture.mp4');
      expect(res.status).toBe(200);
    });

    it('returns Content-Type: video/mp4 for a .mp4 file', async () => {
      const res = await request(app).get('/assets/videos/test-fixture.mp4');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/video\/mp4/);
    });

    it('returns Cache-Control header with at least 1-day max-age — Requirement 10.6', async () => {
      const res = await request(app).get('/assets/videos/test-fixture.mp4');
      expect(res.status).toBe(200);

      const cacheControl = res.headers['cache-control'];
      expect(cacheControl).toBeDefined();

      const match = cacheControl.match(/max-age=(\d+)/);
      expect(match).not.toBeNull();
      const maxAge = parseInt(match[1], 10);
      expect(maxAge).toBeGreaterThanOrEqual(86400);
    });
  });

  // ── Non-existent assets (Requirement 10.5) ─────────────────────────────────

  describe('non-existent asset paths', () => {
    it('returns 404 for a non-existent image', async () => {
      const res = await request(app).get('/assets/images/does-not-exist.png');
      expect(res.status).toBe(404);
    });

    it('returns 404 for a non-existent PDF', async () => {
      const res = await request(app).get('/assets/resume/does-not-exist.pdf');
      expect(res.status).toBe(404);
    });

    it('returns 404 for a non-existent video', async () => {
      const res = await request(app).get('/assets/videos/does-not-exist.mp4');
      expect(res.status).toBe(404);
    });

    it('returns 404 for a completely unknown /assets/ sub-path', async () => {
      const res = await request(app).get('/assets/unknown/path/file.xyz');
      expect(res.status).toBe(404);
    });
  });

  // ── Cache-Control is present on all served asset types (Requirement 10.6) ──

  describe('Cache-Control header is present on all asset types', () => {
    const fixtures = [
      { url: '/assets/images/test-fixture.png', label: 'image' },
      { url: '/assets/resume/test-fixture.pdf', label: 'PDF'   },
      { url: '/assets/videos/test-fixture.mp4', label: 'video' },
    ];

    for (const { url, label } of fixtures) {
      it(`Cache-Control is set for ${label} assets`, async () => {
        const res = await request(app).get(url);
        expect(res.status).toBe(200);
        expect(res.headers['cache-control']).toBeDefined();
        expect(res.headers['cache-control']).toMatch(/max-age=/);
      });
    }
  });
});
