// src/__tests__/upload.bugfix.test.js
// Integration tests for Bug 2 & 3: SVG, PDF, and DOCX file upload support
// Tests that files are physically stored in the backend after upload
//
// Bug 2: SVG files should be accepted (image/svg+xml)
// Bug 3: PDF and DOCX files should be accepted (application/pdf, application/vnd.openxmlformats-officedocument.wordprocessingml.document)

'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');

// ─── Mock the db pool before any module that requires it ────────────
jest.mock('../../database/db', () => ({
  query: jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const app = require('../app');

// ─── Constants ────────────────────────────────────────────────────────

const JWT_SECRET = 'integration-test-secret';
const UPLOADS_DIR = path.join(__dirname, '../../public/assets/uploads/');

// ─── Helpers ─────────────────────────────────────────────────────────

/** Build a valid signed JWT for testing. */
function makeToken(payload = { id: 1, username: 'admin' }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Create a minimal valid SVG file buffer
 */
function createSVGBuffer() {
  const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <circle cx="50" cy="50" r="40" fill="blue" />
</svg>`;
  return Buffer.from(svgContent, 'utf-8');
}

/**
 * Create a minimal valid PDF file buffer
 * This is a minimal PDF structure that most parsers will accept
 */
function createPDFBuffer() {
  const pdfContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj
2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj
3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
/Resources <<
/Font <<
/F1 <<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
>>
>>
>>
endobj
4 0 obj
<<
/Length 44
>>
stream
BT
/F1 12 Tf
100 700 Td
(Test PDF) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000317 00000 n 
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
410
%%EOF`;
  return Buffer.from(pdfContent, 'utf-8');
}

/**
 * Create a minimal valid DOCX file buffer
 * DOCX is a ZIP file containing XML files
 */
function createDOCXBuffer() {
  // For simplicity, we'll create a minimal ZIP structure
  // A real DOCX would have more complex structure, but this is enough for MIME type testing
  // This is a minimal ZIP file with a single text file
  const zipHeader = Buffer.from([
    0x50, 0x4b, 0x03, 0x04, // Local file header signature
    0x0a, 0x00, // Version needed to extract
    0x00, 0x00, // General purpose bit flag
    0x00, 0x00, // Compression method (stored)
    0x00, 0x00, // File last modification time
    0x00, 0x00, // File last modification date
    0x00, 0x00, 0x00, 0x00, // CRC-32
    0x00, 0x00, 0x00, 0x00, // Compressed size
    0x00, 0x00, 0x00, 0x00, // Uncompressed size
    0x08, 0x00, // File name length
    0x00, 0x00, // Extra field length
  ]);
  const fileName = Buffer.from('test.txt');
  const centralDirHeader = Buffer.from([
    0x50, 0x4b, 0x01, 0x02, // Central directory file header signature
    0x0a, 0x00, // Version made by
    0x0a, 0x00, // Version needed to extract
    0x00, 0x00, // General purpose bit flag
    0x00, 0x00, // Compression method
    0x00, 0x00, // File last modification time
    0x00, 0x00, // File last modification date
    0x00, 0x00, 0x00, 0x00, // CRC-32
    0x00, 0x00, 0x00, 0x00, // Compressed size
    0x00, 0x00, 0x00, 0x00, // Uncompressed size
    0x08, 0x00, // File name length
    0x00, 0x00, // Extra field length
    0x00, 0x00, // File comment length
    0x00, 0x00, // Disk number start
    0x00, 0x00, // Internal file attributes
    0x00, 0x00, 0x00, 0x00, // External file attributes
    0x00, 0x00, 0x00, 0x00, // Relative offset of local header
  ]);
  const endOfCentralDir = Buffer.from([
    0x50, 0x4b, 0x05, 0x06, // End of central directory signature
    0x00, 0x00, // Number of this disk
    0x00, 0x00, // Disk where central directory starts
    0x01, 0x00, // Number of central directory records on this disk
    0x01, 0x00, // Total number of central directory records
    0x2e, 0x00, 0x00, 0x00, // Size of central directory
    0x1e, 0x00, 0x00, 0x00, // Offset of start of central directory
    0x00, 0x00, // Comment length
  ]);

  return Buffer.concat([zipHeader, fileName, centralDirHeader, fileName, endOfCentralDir]);
}

/**
 * Clean up test files from uploads directory
 */
function cleanupTestFiles(filenames) {
  filenames.forEach((filename) => {
    const filepath = path.join(UPLOADS_DIR, filename);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }
  });
}

// ─── Setup ───────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.CORS_ORIGIN = '*';
});

// ─── Bug 2 & 3: SVG, PDF, and DOCX file upload tests ─────────────────

describe('POST /api/upload — Bug 2 & 3: SVG, PDF, and DOCX file support', () => {
  const uploadedFiles = [];

  afterAll(() => {
    // Clean up any test files that were uploaded
    cleanupTestFiles(uploadedFiles);
  });

  it('accepts SVG files and stores them physically in the backend', async () => {
    const token = makeToken();
    const svgBuffer = createSVGBuffer();

    const res = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', svgBuffer, {
        filename: 'test-icon.svg',
        contentType: 'image/svg+xml',
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('url');
    expect(typeof res.body.url).toBe('string');
    expect(res.body.url).toMatch(/\/assets\/uploads\//);
    expect(res.body.url).toMatch(/\.svg$/);

    // Extract filename from URL and verify file exists on disk
    const filename = path.basename(res.body.url.replace(/^https?:\/\/[^/]+/, ''));
    uploadedFiles.push(filename);
    const filepath = path.join(UPLOADS_DIR, filename);
    expect(fs.existsSync(filepath)).toBe(true);

    // Verify file content
    const fileContent = fs.readFileSync(filepath, 'utf-8');
    expect(fileContent).toContain('<svg');
    expect(fileContent).toContain('</svg>');
  });

  it('accepts PDF files and stores them physically in the backend', async () => {
    const token = makeToken();
    const pdfBuffer = createPDFBuffer();

    const res = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', pdfBuffer, {
        filename: 'test-resume.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('url');
    expect(typeof res.body.url).toBe('string');
    expect(res.body.url).toMatch(/\/assets\/uploads\//);
    expect(res.body.url).toMatch(/\.pdf$/);

    // Extract filename from URL and verify file exists on disk
    const filename = path.basename(res.body.url.replace(/^https?:\/\/[^/]+/, ''));
    uploadedFiles.push(filename);
    const filepath = path.join(UPLOADS_DIR, filename);
    expect(fs.existsSync(filepath)).toBe(true);

    // Verify file starts with PDF header
    const fileContent = fs.readFileSync(filepath, 'utf-8');
    expect(fileContent).toMatch(/^%PDF-/);
  });

  it('accepts DOCX files and stores them physically in the backend', async () => {
    const token = makeToken();
    const docxBuffer = createDOCXBuffer();

    const res = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', docxBuffer, {
        filename: 'test-document.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('url');
    expect(typeof res.body.url).toBe('string');
    expect(res.body.url).toMatch(/\/assets\/uploads\//);
    expect(res.body.url).toMatch(/\.docx$/);

    // Extract filename from URL and verify file exists on disk
    const filename = path.basename(res.body.url.replace(/^https?:\/\/[^/]+/, ''));
    uploadedFiles.push(filename);
    const filepath = path.join(UPLOADS_DIR, filename);
    expect(fs.existsSync(filepath)).toBe(true);

    // Verify file starts with ZIP header (DOCX is a ZIP file)
    const fileBuffer = fs.readFileSync(filepath);
    expect(fileBuffer[0]).toBe(0x50); // 'P'
    expect(fileBuffer[1]).toBe(0x4b); // 'K'
  });

  it('returns correct asset URLs for uploaded files', async () => {
    const token = makeToken();
    const testFiles = [
      { buffer: createSVGBuffer(), filename: 'icon.svg', contentType: 'image/svg+xml' },
      { buffer: createPDFBuffer(), filename: 'resume.pdf', contentType: 'application/pdf' },
      {
        buffer: createDOCXBuffer(),
        filename: 'document.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
    ];

    for (const testFile of testFiles) {
      const res = await request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', testFile.buffer, {
          filename: testFile.filename,
          contentType: testFile.contentType,
        });

      expect(res.status).toBe(200);
      expect(res.body.url).toMatch(/\/assets\/uploads\//);
      expect(res.body.url).toContain(testFile.filename);

      // Track for cleanup
      const filename = path.basename(res.body.url.replace(/^https?:\/\/[^/]+/, ''));
      uploadedFiles.push(filename);
    }
  });
});
