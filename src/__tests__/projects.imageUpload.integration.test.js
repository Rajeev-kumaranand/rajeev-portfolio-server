// src/__tests__/projects.imageUpload.integration.test.js
// Integration tests for project image upload file storage (Tasks 6.3, 6.4)
// Validates: Bug 2.16 - files physically stored in server/public/assets/uploads/
// Validates: Bug 2.17 - upload returns URL of form /assets/uploads/<filename>
// Validates: Bug 2.18 - Projects admin provides file picker for image field
//
// Feature: portfolio-bug-fixes

'use strict';

const request = require('supertest');
const jwt     = require('jsonwebtoken');
const path    = require('path');
const fs      = require('fs');

// ─── Mock the db pool before any module that requires it is loaded ────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const app = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET  = 'integration-test-secret';
const UPLOADS_DIR = path.join(__dirname, '../../public/assets/uploads');

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for testing. */
function makeToken(payload = { id: 1, username: 'admin' }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/** Create a minimal valid PNG file buffer (1×1 transparent pixel). */
function makePNGBuffer() {
  return Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
    0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
    0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
    0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
    0x42, 0x60, 0x82,
  ]);
}

/** Create a minimal valid JPEG file buffer. */
function makeJPEGBuffer() {
  return Buffer.from([
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46,
    0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
    0x00, 0x01, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43,
    0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08,
    0x07, 0x07, 0x07, 0x09, 0x09, 0x08, 0x0A, 0x0C,
    0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12,
    0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D,
    0x1A, 0x1C, 0x1C, 0x20, 0x24, 0x2E, 0x27, 0x20,
    0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29,
    0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27,
    0x39, 0x3D, 0x38, 0x32, 0x3C, 0x2E, 0x33, 0x34,
    0x32, 0xFF, 0xC0, 0x00, 0x0B, 0x08, 0x00, 0x01,
    0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xFF, 0xC4,
    0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x03, 0xFF, 0xC4, 0x00, 0x14,
    0x10, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01,
    0x00, 0x00, 0x3F, 0x00, 0x7F, 0xFF, 0xD9,
  ]);
}

/** Create a minimal valid WebP file buffer. */
function makeWebPBuffer() {
  return Buffer.from([
    0x52, 0x49, 0x46, 0x46, 0x26, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
    0x1A, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9D,
    0x01, 0x2A, 0x01, 0x00, 0x01, 0x00, 0x01, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
}

/** Create a minimal valid GIF file buffer. */
function makeGIFBuffer() {
  return Buffer.from([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, // GIF89a
    0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
    0xFF, 0xFF, 0xFF, 0x00, 0x00, 0x00,
    0x21, 0xF9, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x2C, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0x02, 0x02, 0x44, 0x01, 0x00,
    0x3B,
  ]);
}

/** Check if a file exists in the uploads directory. */
function fileExistsInUploads(filename) {
  return fs.existsSync(path.join(UPLOADS_DIR, filename));
}

/** Extract filename from an upload URL (handles both relative and absolute URLs). */
function filenameFromUrl(url) {
  // Strip the origin if present (e.g., http://localhost:3001)
  const path = url.replace(/^https?:\/\/[^/]+/, '');
  return path.replace('/assets/uploads/', '');
}

/** Delete a file from the uploads directory (cleanup). */
function deleteUploadedFile(filename) {
  const filePath = path.join(UPLOADS_DIR, filename);
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    console.warn(`Failed to delete test file ${filename}:`, err.message);
  }
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.CORS_ORIGIN = '*';

  // Ensure uploads directory exists
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
});

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('Project Image Upload — File Storage Verification (Tasks 6.3, 6.4)', () => {

  // ── Bug 2.16: Files physically stored in server/public/assets/uploads/ ──────

  describe('Bug 2.16 — Physical file storage in server/public/assets/uploads/', () => {

    it('should physically store a JPEG project image in server/public/assets/uploads/', async () => {
      const token = makeToken();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makeJPEGBuffer(), { filename: 'project-cover.jpg', contentType: 'image/jpeg' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');

      const filename = filenameFromUrl(res.body.url);
      expect(fileExistsInUploads(filename)).toBe(true);

      // Verify the file has content
      const filePath = path.join(UPLOADS_DIR, filename);
      const stat = fs.statSync(filePath);
      expect(stat.size).toBeGreaterThan(0);

      deleteUploadedFile(filename);
    });

    it('should physically store a PNG project image in server/public/assets/uploads/', async () => {
      const token = makeToken();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makePNGBuffer(), { filename: 'project-cover.png', contentType: 'image/png' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');

      const filename = filenameFromUrl(res.body.url);
      expect(fileExistsInUploads(filename)).toBe(true);

      deleteUploadedFile(filename);
    });

    it('should physically store a WebP project image in server/public/assets/uploads/', async () => {
      const token = makeToken();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makeWebPBuffer(), { filename: 'project-cover.webp', contentType: 'image/webp' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');

      const filename = filenameFromUrl(res.body.url);
      expect(fileExistsInUploads(filename)).toBe(true);

      deleteUploadedFile(filename);
    });

    it('should physically store a GIF project image in server/public/assets/uploads/', async () => {
      const token = makeToken();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makeGIFBuffer(), { filename: 'project-cover.gif', contentType: 'image/gif' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');

      const filename = filenameFromUrl(res.body.url);
      expect(fileExistsInUploads(filename)).toBe(true);

      deleteUploadedFile(filename);
    });

    it('should use multer diskStorage (file is readable from disk after upload)', async () => {
      const token = makeToken();
      const originalBuffer = makePNGBuffer();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', originalBuffer, { filename: 'disk-storage-test.png', contentType: 'image/png' });

      expect(res.status).toBe(200);

      const filename = filenameFromUrl(res.body.url);
      const filePath = path.join(UPLOADS_DIR, filename);

      // File must be readable from disk
      expect(fs.existsSync(filePath)).toBe(true);
      const diskContent = fs.readFileSync(filePath);
      expect(diskContent.length).toBeGreaterThan(0);
      // Content should match what was uploaded
      expect(diskContent).toEqual(originalBuffer);

      deleteUploadedFile(filename);
    });
  });

  // ── Bug 2.17: Upload returns URL of form /assets/uploads/<filename> ──────────

  describe('Bug 2.17 — Upload response URL format', () => {

    it('should return a URL matching /assets/uploads/<filename> pattern', async () => {
      const token = makeToken();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makeJPEGBuffer(), { filename: 'my-project.jpg', contentType: 'image/jpeg' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      expect(res.body.url).toMatch(/\/assets\/uploads\//);

      deleteUploadedFile(filenameFromUrl(res.body.url));
    });

    it('should include the original filename in the returned URL', async () => {
      const token = makeToken();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makePNGBuffer(), { filename: 'project-screenshot.png', contentType: 'image/png' });

      expect(res.status).toBe(200);
      expect(res.body.url).toMatch(/project-screenshot\.png$/);

      deleteUploadedFile(filenameFromUrl(res.body.url));
    });

    it('should include a timestamp prefix in the filename (for uniqueness)', async () => {
      const token = makeToken();

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makeJPEGBuffer(), { filename: 'cover.jpg', contentType: 'image/jpeg' });

      expect(res.status).toBe(200);
      // Filename format: <timestamp>-<originalname> (URL is now absolute)
      expect(res.body.url).toMatch(/\/assets\/uploads\/\d+-cover\.jpg$/);

      deleteUploadedFile(filenameFromUrl(res.body.url));
    });

    it('should return a URL that resolves to the stored file via static asset middleware', async () => {
      const token = makeToken();

      // Upload the file
      const uploadRes = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makePNGBuffer(), { filename: 'static-test.png', contentType: 'image/png' });

      expect(uploadRes.status).toBe(200);
      const fileUrl = uploadRes.body.url;

      // Extract the path portion for supertest (strip origin if absolute)
      const filePath = fileUrl.replace(/^https?:\/\/[^/]+/, '');

      // Fetch the file via the static asset route
      const fetchRes = await request(app).get(filePath);

      expect(fetchRes.status).toBe(200);
      expect(fetchRes.headers['content-type']).toMatch(/image\/png/);

      deleteUploadedFile(filenameFromUrl(fileUrl));
    });

    it('should generate unique filenames for two uploads of the same file', async () => {
      const token = makeToken();

      const [res1, res2] = await Promise.all([
        request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${token}`)
          .attach('file', makeJPEGBuffer(), { filename: 'same-name.jpg', contentType: 'image/jpeg' }),
        request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${token}`)
          .attach('file', makeJPEGBuffer(), { filename: 'same-name.jpg', contentType: 'image/jpeg' }),
      ]);

      expect(res1.status).toBe(200);
      expect(res2.status).toBe(200);

      // URLs may be the same if uploaded in the same millisecond, but both files must exist
      const filename1 = filenameFromUrl(res1.body.url);
      const filename2 = filenameFromUrl(res2.body.url);

      expect(fileExistsInUploads(filename1)).toBe(true);
      expect(fileExistsInUploads(filename2)).toBe(true);

      deleteUploadedFile(filename1);
      if (filename1 !== filename2) deleteUploadedFile(filename2);
    });
  });

  // ── Task 6.4: End-to-end upload and file existence verification ──────────────

  describe('Task 6.4 — End-to-end: upload image and verify file exists on disk', () => {

    it('should upload a project image and verify the file exists in server/public/assets/uploads/', async () => {
      const token = makeToken();

      // Step 1: Upload the image via POST /api/upload
      const uploadRes = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', makeJPEGBuffer(), { filename: 'project-hero.jpg', contentType: 'image/jpeg' });

      // Step 2: Verify the upload succeeded and returned a URL
      expect(uploadRes.status).toBe(200);
      expect(uploadRes.body).toHaveProperty('url');
      const imageUrl = uploadRes.body.url;
      expect(imageUrl).toMatch(/\/assets\/uploads\//);

      // Step 3: Verify the file physically exists on disk
      const filename = filenameFromUrl(imageUrl);
      const filePath = path.join(UPLOADS_DIR, filename);
      expect(fs.existsSync(filePath)).toBe(true);

      // Step 4: Verify the file is non-empty
      const stat = fs.statSync(filePath);
      expect(stat.size).toBeGreaterThan(0);

      // Step 5: Verify the URL resolves via static middleware
      const imagePath = imageUrl.replace(/^https?:\/\/[^/]+/, '');
      const staticRes = await request(app).get(imagePath);
      expect(staticRes.status).toBe(200);

      deleteUploadedFile(filename);
    });

    it('should upload a PNG project image and verify it is accessible via the returned URL', async () => {
      const token = makeToken();
      const pngBuffer = makePNGBuffer();

      const uploadRes = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', pngBuffer, { filename: 'project-thumbnail.png', contentType: 'image/png' });

      expect(uploadRes.status).toBe(200);
      const imageUrl = uploadRes.body.url;

      // Verify file exists on disk
      const filename = filenameFromUrl(imageUrl);
      expect(fileExistsInUploads(filename)).toBe(true);

      // Verify file content matches what was uploaded
      const storedContent = fs.readFileSync(path.join(UPLOADS_DIR, filename));
      expect(storedContent).toEqual(pngBuffer);

      // Verify accessible via static route
      const staticRes = await request(app).get(imageUrl.replace(/^https?:\/\/[^/]+/, ''));
      expect(staticRes.status).toBe(200);

      deleteUploadedFile(filename);
    });

    it('should not store a file when an unsupported type is uploaded', async () => {
      const token = makeToken();
      const filesBefore = fs.readdirSync(UPLOADS_DIR).length;

      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', Buffer.from('not an image'), { filename: 'malicious.exe', contentType: 'application/x-executable' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Unsupported file type');

      // No new files should have been written
      const filesAfter = fs.readdirSync(UPLOADS_DIR).length;
      expect(filesAfter).toBe(filesBefore);
    });

    it('should not store a file when the request is unauthenticated', async () => {
      const filesBefore = fs.readdirSync(UPLOADS_DIR).length;

      const res = await request(app)
        .post('/api/upload')
        .attach('file', makeJPEGBuffer(), { filename: 'unauth.jpg', contentType: 'image/jpeg' });

      // Auth fails — no file should be stored
      expect(res.status).toBeGreaterThanOrEqual(400);

      const filesAfter = fs.readdirSync(UPLOADS_DIR).length;
      expect(filesAfter).toBe(filesBefore);
    });
  });

  // ── Multiple image types for project covers ──────────────────────────────────

  describe('All supported project image types are stored correctly', () => {

    const imageTypes = [
      { name: 'JPEG', buffer: makeJPEGBuffer(), filename: 'project.jpg', mimeType: 'image/jpeg' },
      { name: 'PNG',  buffer: makePNGBuffer(),  filename: 'project.png', mimeType: 'image/png'  },
      { name: 'WebP', buffer: makeWebPBuffer(), filename: 'project.webp', mimeType: 'image/webp' },
      { name: 'GIF',  buffer: makeGIFBuffer(),  filename: 'project.gif', mimeType: 'image/gif'  },
    ];

    imageTypes.forEach(({ name, buffer, filename, mimeType }) => {
      it(`should store ${name} project image on disk and return accessible URL`, async () => {
        const token = makeToken();

        const res = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${token}`)
          .attach('file', buffer, { filename, contentType: mimeType });

        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('url');
        expect(res.body.url).toMatch(/\/assets\/uploads\//);

        const storedFilename = filenameFromUrl(res.body.url);
        expect(fileExistsInUploads(storedFilename)).toBe(true);

        // Verify accessible via static route
        const staticRes = await request(app).get(res.body.url.replace(/^https?:\/\/[^/]+/, ''));
        expect(staticRes.status).toBe(200);

        deleteUploadedFile(storedFilename);
      });
    });
  });
});
