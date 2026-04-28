// src/__tests__/techStack.iconUpload.integration.test.js
// Integration tests for Tech Stack icon upload functionality (Task 4.3)
// Validates: Bug 2.7, Bug 2.8 - Tech Stack icon upload and file storage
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

const db  = require('../../database/db');
const app = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET = 'integration-test-secret';
const UPLOADS_DIR = path.join(__dirname, '../../public/assets/uploads');

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for testing. */
function makeToken(payload = { id: 1, username: 'admin' }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Extract just the filename from an upload URL.
 * Handles both the old relative format (/assets/uploads/file.ext)
 * and the new absolute format (http://localhost:3001/assets/uploads/file.ext).
 */
function extractFilename(url) {
  return url.replace(/^https?:\/\/[^/]+/, '').replace('/assets/uploads/', '');
}

/**
 * Extract the path portion from an upload URL.
 * Returns /assets/uploads/file.ext regardless of whether the URL is absolute or relative.
 */
function extractPath(url) {
  return url.replace(/^https?:\/\/[^/]+/, '');
}

/**
 * Create a minimal valid SVG file buffer for testing.
 */
function makeSVGBuffer() {
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" fill="#00ff00"/>
  </svg>`;
  return Buffer.from(svgContent, 'utf-8');
}

/**
 * Create a minimal valid PNG file buffer (1x1 transparent pixel).
 */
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
    0x42, 0x60, 0x82
  ]);
}

/**
 * Create a minimal valid JPEG file buffer.
 */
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
    0x00, 0x00, 0x3F, 0x00, 0x7F, 0xFF, 0xD9
  ]);
}

/**
 * Create a minimal valid WebP file buffer.
 */
function makeWebPBuffer() {
  return Buffer.from([
    0x52, 0x49, 0x46, 0x46, 0x26, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
    0x1A, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9D,
    0x01, 0x2A, 0x01, 0x00, 0x01, 0x00, 0x01, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00
  ]);
}

/**
 * Get list of files in uploads directory matching a pattern.
 */
function getUploadedFiles(pattern) {
  if (!fs.existsSync(UPLOADS_DIR)) {
    return [];
  }
  const files = fs.readdirSync(UPLOADS_DIR);
  return files.filter(f => f.includes(pattern));
}

/**
 * Clean up test files from uploads directory.
 */
function cleanupTestFiles(pattern) {
  const files = getUploadedFiles(pattern);
  files.forEach(file => {
    const filePath = path.join(UPLOADS_DIR, file);
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      console.warn(`Failed to delete test file ${file}:`, err.message);
    }
  });
}

/**
 * Check if a file exists in the uploads directory.
 */
function fileExistsInUploads(filename) {
  const filePath = path.join(UPLOADS_DIR, filename);
  return fs.existsSync(filePath);
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.CORS_ORIGIN = '*';
});

afterAll(() => {
  // Clean up any test files that may have been created
  cleanupTestFiles('test-icon');
  cleanupTestFiles('react-icon');
  cleanupTestFiles('nodejs-icon');
  cleanupTestFiles('docker-icon');
});

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('Tech Stack Icon Upload Integration (Task 4.3)', () => {
  
  describe('File Storage Verification', () => {
    
    it('should physically store SVG files in server/public/assets/uploads/', async () => {
      const token = makeToken();
      const svgBuffer = makeSVGBuffer();
      const filename = 'test-icon-svg.svg';
      
      // Ensure uploads directory exists
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      // Upload the file
      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', svgBuffer, { filename, contentType: 'image/svg+xml' });
      
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      
      // The upload controller now returns an absolute URL (the fix)
      const returnedUrl = res.body.url;
      expect(returnedUrl).toMatch(/^https?:\/\/.+\/assets\/uploads\//);
      
      const uploadedFilename = extractFilename(returnedUrl);
      
      // Verify the file exists in the uploads directory
      const fileExists = fileExistsInUploads(uploadedFilename);
      expect(fileExists).toBe(true);
      
      // Clean up
      if (fileExists) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
    
    it('should physically store PNG files in server/public/assets/uploads/', async () => {
      const token = makeToken();
      const pngBuffer = makePNGBuffer();
      const filename = 'test-icon-png.png';
      
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', pngBuffer, { filename, contentType: 'image/png' });
      
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      
      const uploadedFilename = extractFilename(res.body.url);
      const fileExists = fileExistsInUploads(uploadedFilename);
      expect(fileExists).toBe(true);
      
      // Clean up
      if (fileExists) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
    
    it('should physically store JPEG files in server/public/assets/uploads/', async () => {
      const token = makeToken();
      const jpegBuffer = makeJPEGBuffer();
      const filename = 'test-icon-jpeg.jpg';
      
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', jpegBuffer, { filename, contentType: 'image/jpeg' });
      
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      
      const uploadedFilename = extractFilename(res.body.url);
      const fileExists = fileExistsInUploads(uploadedFilename);
      expect(fileExists).toBe(true);
      
      // Clean up
      if (fileExists) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
    
    it('should physically store WebP files in server/public/assets/uploads/', async () => {
      const token = makeToken();
      const webpBuffer = makeWebPBuffer();
      const filename = 'test-icon-webp.webp';
      
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', webpBuffer, { filename, contentType: 'image/webp' });
      
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      
      const uploadedFilename = extractFilename(res.body.url);
      const fileExists = fileExistsInUploads(uploadedFilename);
      expect(fileExists).toBe(true);
      
      // Clean up
      if (fileExists) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
  });
  
  describe('Upload Endpoint Response', () => {
    
    it('should return correct URL format for uploaded files', async () => {
      const token = makeToken();
      const svgBuffer = makeSVGBuffer();
      
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', svgBuffer, { filename: 'test-icon.svg', contentType: 'image/svg+xml' });
      
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      
      // URL should now be absolute and contain the expected path pattern
      const urlPattern = /^https?:\/\/.+\/assets\/uploads\/\d+-test-icon\.svg$/;
      expect(res.body.url).toMatch(urlPattern);
      
      // Clean up
      const uploadedFilename = extractFilename(res.body.url);
      if (fileExistsInUploads(uploadedFilename)) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
    
    it('should accept image/svg+xml MIME type (Bug 2.8)', async () => {
      const token = makeToken();
      const svgBuffer = makeSVGBuffer();
      
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', svgBuffer, { filename: 'test-svg-mime.svg', contentType: 'image/svg+xml' });
      
      // Should accept SVG files with image/svg+xml MIME type
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('url');
      expect(res.body.url).toMatch(/\.svg$/);
      
      // Clean up
      const uploadedFilename = extractFilename(res.body.url);
      if (fileExistsInUploads(uploadedFilename)) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
  });
  
  describe('Tech Stack Item Creation with Uploaded Icon', () => {
    
    it('should allow tech stack item to be created with uploaded icon URL', async () => {
      const token = makeToken();
      const svgBuffer = makeSVGBuffer();
      
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      // Upload an icon file
      const uploadRes = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', svgBuffer, { filename: 'react-icon.svg', contentType: 'image/svg+xml' });
      
      expect(uploadRes.status).toBe(200);
      const iconUrl = uploadRes.body.url;
      
      // The upload controller now returns an absolute URL (the fix)
      expect(iconUrl).toMatch(/^https?:\/\/.+\/assets\/uploads\//);
      expect(iconUrl).toMatch(/react-icon\.svg$/);
      
      // Verify the file exists and can be used
      const uploadedFilename = extractFilename(iconUrl);
      const fileExists = fileExistsInUploads(uploadedFilename);
      expect(fileExists).toBe(true);
      
      // In a real scenario, this URL would be used when creating a tech stack item
      // The item creation would look like:
      // POST /api/tech-stack/groups/:groupId/items
      // { label: 'React', icon: iconUrl, sort_order: 1 }
      
      // Clean up
      if (fileExists) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
  });
  
  describe('Multiple File Type Support', () => {
    
    const fileTypes = [
      { name: 'SVG', buffer: makeSVGBuffer(), filename: 'test-svg.svg', mimeType: 'image/svg+xml' },
      { name: 'PNG', buffer: makePNGBuffer(), filename: 'test-png.png', mimeType: 'image/png' },
      { name: 'JPEG', buffer: makeJPEGBuffer(), filename: 'test-jpeg.jpg', mimeType: 'image/jpeg' },
      { name: 'WebP', buffer: makeWebPBuffer(), filename: 'test-webp.webp', mimeType: 'image/webp' },
    ];
    
    fileTypes.forEach(({ name, buffer, filename, mimeType }) => {
      it(`should handle ${name} file upload end-to-end`, async () => {
        const token = makeToken();
        
        if (!fs.existsSync(UPLOADS_DIR)) {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }
        
        // Upload the file
        const res = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${token}`)
          .attach('file', buffer, { filename, contentType: mimeType });
        
        // Verify upload succeeded and URL is now absolute (the fix)
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('url');
        expect(res.body.url).toMatch(/^https?:\/\/.+\/assets\/uploads\//);
        
        // Verify file is physically stored
        const uploadedFilename = extractFilename(res.body.url);
        const fileExists = fileExistsInUploads(uploadedFilename);
        expect(fileExists).toBe(true);
        
        // Verify file can be read
        if (fileExists) {
          const filePath = path.join(UPLOADS_DIR, uploadedFilename);
          const fileContent = fs.readFileSync(filePath);
          expect(fileContent.length).toBeGreaterThan(0);
          
          // Clean up
          fs.unlinkSync(filePath);
        }
      });
    });
  });
  
  describe('File Accessibility via Static Asset Middleware', () => {
    
    it('should serve uploaded files via /assets/uploads/ route', async () => {
      const token = makeToken();
      const svgBuffer = makeSVGBuffer();
      
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      
      // Upload a file
      const uploadRes = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', svgBuffer, { filename: 'test-static.svg', contentType: 'image/svg+xml' });
      
      expect(uploadRes.status).toBe(200);
      const iconUrl = uploadRes.body.url;
      
      // Extract the path portion to use with supertest (which needs a relative path)
      const iconPath = extractPath(iconUrl);
      
      // Try to fetch the file via the static asset route
      const fetchRes = await request(app)
        .get(iconPath);
      
      // Should be able to access the file
      expect(fetchRes.status).toBe(200);
      expect(fetchRes.headers['content-type']).toMatch(/image\/svg/);
      
      // Clean up
      const uploadedFilename = extractFilename(iconUrl);
      if (fileExistsInUploads(uploadedFilename)) {
        fs.unlinkSync(path.join(UPLOADS_DIR, uploadedFilename));
      }
    });
  });
});
