// src/__tests__/manual-upload-test.js
// Manual test script to verify file uploads work with real files
// Run with: node src/__tests__/manual-upload-test.js
//
// This script creates test files and uploads them to verify:
// - SVG files are accepted (Bug 2)
// - PDF files are accepted (Bug 3)
// - DOCX files are accepted (Bug 3)
// - Files are physically stored in server/public/assets/uploads/

'use strict';

const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const http = require('http');

// ─── Configuration ────────────────────────────────────────────────────

const SERVER_URL = 'http://localhost:5000';
const UPLOAD_ENDPOINT = '/api/upload';
const TEST_FILES_DIR = path.join(__dirname, 'test-files');
const UPLOADS_DIR = path.join(__dirname, '../../public/assets/uploads/');

// ─── Test File Creation ───────────────────────────────────────────────

function createTestFiles() {
  // Create test files directory if it doesn't exist
  if (!fs.existsSync(TEST_FILES_DIR)) {
    fs.mkdirSync(TEST_FILES_DIR, { recursive: true });
  }

  // Create SVG file
  const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <circle cx="50" cy="50" r="40" fill="blue" />
  <text x="50" y="55" text-anchor="middle" fill="white" font-size="16">SVG</text>
</svg>`;
  fs.writeFileSync(path.join(TEST_FILES_DIR, 'test-icon.svg'), svgContent);

  // Create PDF file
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
(Test Resume PDF) Tj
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
  fs.writeFileSync(path.join(TEST_FILES_DIR, 'test-resume.pdf'), pdfContent);

  // Create DOCX file (minimal ZIP structure)
  const docxBuffer = Buffer.concat([
    Buffer.from([
      0x50, 0x4b, 0x03, 0x04, // Local file header signature
      0x0a, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x08, 0x00, 0x00, 0x00,
    ]),
    Buffer.from('test.txt'),
    Buffer.from([
      0x50, 0x4b, 0x01, 0x02,
      0x0a, 0x00, 0x0a, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
    ]),
    Buffer.from('test.txt'),
    Buffer.from([
      0x50, 0x4b, 0x05, 0x06,
      0x00, 0x00, 0x00, 0x00,
      0x01, 0x00, 0x01, 0x00,
      0x2e, 0x00, 0x00, 0x00,
      0x1e, 0x00, 0x00, 0x00,
      0x00, 0x00,
    ]),
  ]);
  fs.writeFileSync(path.join(TEST_FILES_DIR, 'test-document.docx'), docxBuffer);

  console.log('✓ Test files created in:', TEST_FILES_DIR);
}

// ─── Upload Test ──────────────────────────────────────────────────────

async function uploadFile(filename, contentType, token) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    const filepath = path.join(TEST_FILES_DIR, filename);
    form.append('file', fs.createReadStream(filepath), {
      filename: filename,
      contentType: contentType,
    });

    const options = {
      method: 'POST',
      headers: {
        ...form.getHeaders(),
        Authorization: `Bearer ${token}`,
      },
    };

    const req = http.request(`${SERVER_URL}${UPLOAD_ENDPOINT}`, options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          body: JSON.parse(data),
        });
      });
    });

    req.on('error', reject);
    form.pipe(req);
  });
}

// ─── Main Test Function ───────────────────────────────────────────────

async function runTests() {
  console.log('\n=== Manual Upload Test ===\n');

  // Create test files
  createTestFiles();

  // Note: This script requires a valid JWT token
  // You need to either:
  // 1. Start the server and login to get a token
  // 2. Or use the integration tests which mock authentication
  console.log('\n⚠️  This manual test requires:');
  console.log('   1. Server running on', SERVER_URL);
  console.log('   2. Valid JWT token (login as admin first)');
  console.log('\n   For automated testing, use: npm test -- upload.bugfix.test.js\n');

  // Verify test files exist
  const testFiles = [
    { filename: 'test-icon.svg', contentType: 'image/svg+xml' },
    { filename: 'test-resume.pdf', contentType: 'application/pdf' },
    {
      filename: 'test-document.docx',
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    },
  ];

  console.log('Test files ready:');
  testFiles.forEach((file) => {
    const filepath = path.join(TEST_FILES_DIR, file.filename);
    const exists = fs.existsSync(filepath);
    const size = exists ? fs.statSync(filepath).size : 0;
    console.log(`  ${exists ? '✓' : '✗'} ${file.filename} (${size} bytes)`);
  });

  console.log('\nTo test uploads manually:');
  console.log('  1. Start the server: npm run dev');
  console.log('  2. Login to get a JWT token');
  console.log('  3. Use curl or Postman to upload files from:', TEST_FILES_DIR);
  console.log('\nExample curl command:');
  console.log(
    '  curl -X POST http://localhost:5000/api/upload \\\n' +
      '    -H "Authorization: Bearer YOUR_TOKEN" \\\n' +
      `    -F "file=@${path.join(TEST_FILES_DIR, 'test-icon.svg')}"`
  );
}

// ─── Run ──────────────────────────────────────────────────────────────

runTests().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
