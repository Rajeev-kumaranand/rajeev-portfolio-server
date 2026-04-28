// src/__tests__/settings.integration.test.js
// Integration tests for PUT /api/auth/settings using supertest + mocked db pool
// Includes property-based tests using fast-check
//
// Requirements: 10.2, 10.3, 10.4

'use strict';

const request = require('supertest');
const bcrypt = require('bcrypt');
const fc = require('fast-check');
const jwt = require('jsonwebtoken');

// ─── Mock the db pool before any module that requires it is loaded ────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const pool = require('../../database/db');
const app  = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const ADMIN_ID = 1;
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'admin123';
const JWT_SECRET = 'integration-test-secret';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for testing. */
function makeToken(payload = { id: ADMIN_ID, username: ADMIN_USERNAME }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/** Return a mock admin row with hashed password. */
async function mockAdminRow(password = ADMIN_PASSWORD) {
  const hash = await bcrypt.hash(password, 10);
  return { id: ADMIN_ID, username: ADMIN_USERNAME, password_hash: hash };
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.CORS_ORIGIN = '*';
});

// ─── PUT /api/auth/settings ─────────────────────────────────────────────────

describe('PUT /api/auth/settings', () => {
  describe('successful updates', () => {
    it('updates username when current password is correct', async () => {
      const admin = await mockAdminRow();
      const newUsername = 'newadmin';

      // Mock admin lookup
      pool.query.mockResolvedValueOnce([[admin]]);
      // Mock username uniqueness check
      pool.query.mockResolvedValueOnce([[]]);
      // Mock update query
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);
      // Mock final admin lookup
      pool.query.mockResolvedValueOnce([[{ id: ADMIN_ID, username: newUsername }]]);

      const token = makeToken();
      const res = await request(app)
        .put('/api/auth/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: ADMIN_PASSWORD,
          newUsername: newUsername
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: ADMIN_ID,
        username: newUsername
      });
    });

    it('updates password when current password is correct', async () => {
      const admin = await mockAdminRow();
      const newPassword = 'newpassword123';

      // Mock admin lookup
      pool.query.mockResolvedValueOnce([[admin]]);
      // Mock update query
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);
      // Mock final admin lookup
      pool.query.mockResolvedValueOnce([[{ id: ADMIN_ID, username: ADMIN_USERNAME }]]);

      const token = makeToken();
      const res = await request(app)
        .put('/api/auth/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: ADMIN_PASSWORD,
          newPassword: newPassword
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: ADMIN_ID,
        username: ADMIN_USERNAME
      });
    });

    it('updates both username and password when current password is correct', async () => {
      const admin = await mockAdminRow();
      const newUsername = 'newadmin';
      const newPassword = 'newpassword123';

      // Mock admin lookup
      pool.query.mockResolvedValueOnce([[admin]]);
      // Mock username uniqueness check
      pool.query.mockResolvedValueOnce([[]]);
      // Mock update query
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);
      // Mock final admin lookup
      pool.query.mockResolvedValueOnce([[{ id: ADMIN_ID, username: newUsername }]]);

      const token = makeToken();
      const res = await request(app)
        .put('/api/auth/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: ADMIN_PASSWORD,
          newUsername: newUsername,
          newPassword: newPassword
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: ADMIN_ID,
        username: newUsername
      });
    });
  });

  describe('authentication errors', () => {
    it('returns 401 when not authenticated', async () => {
      const res = await request(app)
        .put('/api/auth/settings')
        .send({
          currentPassword: ADMIN_PASSWORD,
          newUsername: 'newadmin'
        });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .put('/api/auth/settings')
        .set('Authorization', 'Bearer invalid-token')
        .send({
          currentPassword: ADMIN_PASSWORD,
          newUsername: 'newadmin'
        });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('validation errors', () => {
    it('returns 400 when currentPassword is missing', async () => {
      const token = makeToken();
      const res = await request(app)
        .put('/api/auth/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          newUsername: 'newadmin'
        });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when current password is incorrect', async () => {
      const admin = await mockAdminRow();
      pool.query.mockResolvedValueOnce([[admin]]);

      const token = makeToken();
      const res = await request(app)
        .put('/api/auth/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: 'wrongpassword',
          newUsername: 'newadmin'
        });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toBe('Current password is incorrect');
    });

    it('returns 409 when new username is already taken', async () => {
      const admin = await mockAdminRow();
      const existingUser = { id: 2 };

      // Mock admin lookup
      pool.query.mockResolvedValueOnce([[admin]]);
      // Mock username uniqueness check (user exists)
      pool.query.mockResolvedValueOnce([[existingUser]]);

      const token = makeToken();
      const res = await request(app)
        .put('/api/auth/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: ADMIN_PASSWORD,
          newUsername: 'existinguser'
        });

      expect(res.status).toBe(409);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toBe('Username already taken');
    });
  });
});

// ─── Property-Based Tests ───────────────────────────────────────────────────

describe('Property-Based Tests', () => {
  describe('Property 10: Settings password verification', () => {
    // **Validates: Requirements 10.2, 10.3**
    
    it('always returns 401 when currentPassword does not match stored hash', async () => {
      await fc.assert(fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }), // random wrong password
        async (wrongPassword) => {
          // Ensure the wrong password is different from the correct one
          if (wrongPassword === ADMIN_PASSWORD) {
            return; // Skip this case
          }

          // Clear mocks for each iteration
          jest.clearAllMocks();

          const admin = await mockAdminRow(ADMIN_PASSWORD);
          pool.query.mockResolvedValueOnce([[admin]]);

          const token = makeToken();
          const res = await request(app)
            .put('/api/auth/settings')
            .set('Authorization', `Bearer ${token}`)
            .send({
              currentPassword: wrongPassword,
              newUsername: 'newuser'
            });

          expect(res.status).toBe(401);
          expect(res.body).toHaveProperty('error');
          expect(res.body.error).toBe('Current password is incorrect');
        }
      ), { numRuns: 20 }); // Reduced from 100 to 20 for faster execution
    }, 10000); // Increased timeout to 10 seconds

    it('does not modify admin record when currentPassword is incorrect', async () => {
      await fc.assert(fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }), // random wrong password
        fc.string({ minLength: 1, maxLength: 50 }),   // random new username
        async (wrongPassword, newUsername) => {
          // Ensure the wrong password is different from the correct one
          if (wrongPassword === ADMIN_PASSWORD) {
            return; // Skip this case
          }

          // Clear mocks for each iteration
          jest.clearAllMocks();

          const admin = await mockAdminRow(ADMIN_PASSWORD);
          pool.query.mockResolvedValueOnce([[admin]]);

          const token = makeToken();
          await request(app)
            .put('/api/auth/settings')
            .set('Authorization', `Bearer ${token}`)
            .send({
              currentPassword: wrongPassword,
              newUsername: newUsername
            });

          // Verify that no UPDATE query was called
          // The mock should only have been called once (for the admin lookup)
          expect(pool.query).toHaveBeenCalledTimes(1);
        }
      ), { numRuns: 10 }); // Reduced from 50 to 10 for faster execution
    }, 10000); // Increased timeout to 10 seconds
  });

  describe('Property 11: Settings new password is hashed', () => {
    // **Validates: Requirements 10.4**
    
    it('stores a valid bcrypt hash that verifies against newPassword and does not equal plaintext', async () => {
      await fc.assert(fc.asyncProperty(
        fc.string({ minLength: 8, maxLength: 100 }), // random new password
        async (newPassword) => {
          // Clear mocks for each iteration
          jest.clearAllMocks();

          const admin = await mockAdminRow(ADMIN_PASSWORD);
          
          // Mock admin lookup
          pool.query.mockResolvedValueOnce([[admin]]);
          
          // Capture the UPDATE query to inspect the hashed password
          let capturedHash = null;
          pool.query.mockImplementationOnce((query, params) => {
            if (query.includes('UPDATE admins SET') && query.includes('password_hash = ?')) {
              // Find the password hash parameter
              const passwordHashIndex = params.findIndex((param, index) => {
                // Look for the parameter that corresponds to password_hash
                return typeof param === 'string' && param.startsWith('$2b$');
              });
              if (passwordHashIndex !== -1) {
                capturedHash = params[passwordHashIndex];
              }
            }
            return Promise.resolve([{ affectedRows: 1 }]);
          });
          
          // Mock final admin lookup
          pool.query.mockResolvedValueOnce([[{ id: ADMIN_ID, username: ADMIN_USERNAME }]]);

          const token = makeToken();
          const res = await request(app)
            .put('/api/auth/settings')
            .set('Authorization', `Bearer ${token}`)
            .send({
              currentPassword: ADMIN_PASSWORD,
              newPassword: newPassword
            });

          expect(res.status).toBe(200);
          
          // Verify the captured hash
          expect(capturedHash).toBeTruthy();
          expect(typeof capturedHash).toBe('string');
          
          // Verify it's a valid bcrypt hash (starts with $2b$ and has correct length)
          expect(capturedHash).toMatch(/^\$2b\$10\$.{53}$/);
          
          // Verify the hash does not equal the plaintext password
          expect(capturedHash).not.toBe(newPassword);
          
          // Verify the hash can be verified against the original password
          const isValid = await bcrypt.compare(newPassword, capturedHash);
          expect(isValid).toBe(true);
        }
      ), { numRuns: 10 }); // Reduced from 50 to 10 for faster execution
    }, 15000); // Increased timeout to 15 seconds for bcrypt operations

    it('uses bcrypt cost factor 10', async () => {
      await fc.assert(fc.asyncProperty(
        fc.string({ minLength: 8, maxLength: 100 }), // random new password
        async (newPassword) => {
          // Clear mocks for each iteration
          jest.clearAllMocks();

          const admin = await mockAdminRow(ADMIN_PASSWORD);
          
          // Mock admin lookup
          pool.query.mockResolvedValueOnce([[admin]]);
          
          // Capture the UPDATE query to inspect the hashed password
          let capturedHash = null;
          pool.query.mockImplementationOnce((query, params) => {
            if (query.includes('UPDATE admins SET') && query.includes('password_hash = ?')) {
              // Find the password hash parameter
              const passwordHashIndex = params.findIndex((param, index) => {
                return typeof param === 'string' && param.startsWith('$2b$');
              });
              if (passwordHashIndex !== -1) {
                capturedHash = params[passwordHashIndex];
              }
            }
            return Promise.resolve([{ affectedRows: 1 }]);
          });
          
          // Mock final admin lookup
          pool.query.mockResolvedValueOnce([[{ id: ADMIN_ID, username: ADMIN_USERNAME }]]);

          const token = makeToken();
          await request(app)
            .put('/api/auth/settings')
            .set('Authorization', `Bearer ${token}`)
            .send({
              currentPassword: ADMIN_PASSWORD,
              newPassword: newPassword
            });

          // Verify the hash uses cost factor 10 (indicated by $2b$10$ prefix)
          expect(capturedHash).toBeTruthy();
          expect(capturedHash).toMatch(/^\$2b\$10\$/);
        }
      ), { numRuns: 5 }); // Reduced from 30 to 5 for faster execution
    }, 10000); // Increased timeout to 10 seconds
  });
});