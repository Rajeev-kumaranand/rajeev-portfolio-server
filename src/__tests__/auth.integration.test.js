// src/__tests__/auth.integration.test.js
// Integration tests for POST /api/auth/login and GET /api/auth/me
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 1.1, 1.2, 1.4, 1.5, 1.6

'use strict';

const request = require('supertest');
const bcrypt  = require('bcrypt');
const jwt     = require('jsonwebtoken');

// ─── Mock the db pool before any module that requires it is loaded ────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const pool = require('../../database/db');
const app  = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const ADMIN_ID       = 1;
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'admin123';
const JWT_SECRET     = 'integration-test-secret';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for the test admin. */
function makeToken(payload = { id: ADMIN_ID, username: ADMIN_USERNAME }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/** Return a mock pool.query result for a successful admin lookup. */
async function mockAdminRow() {
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  return [[{ id: ADMIN_ID, username: ADMIN_USERNAME, password_hash: hash }]];
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET     = JWT_SECRET;
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.CORS_ORIGIN    = '*';
});

// ─── POST /api/auth/login ─────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
  describe('valid credentials', () => {
    it('returns 200 with a token and admin object', async () => {
      pool.query.mockResolvedValueOnce(await mockAdminRow());

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(typeof res.body.token).toBe('string');
      expect(res.body).toHaveProperty('admin');
      expect(res.body.admin).toMatchObject({
        id:       ADMIN_ID,
        username: ADMIN_USERNAME,
      });
    });

    it('returns a JWT that decodes to the correct payload', async () => {
      pool.query.mockResolvedValueOnce(await mockAdminRow());

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD });

      expect(res.status).toBe(200);

      const decoded = jwt.verify(res.body.token, JWT_SECRET);
      expect(decoded.id).toBe(ADMIN_ID);
      expect(decoded.username).toBe(ADMIN_USERNAME);
    });

    it('does not expose password_hash in the response', async () => {
      pool.query.mockResolvedValueOnce(await mockAdminRow());

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD });

      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain('password_hash');
    });
  });

  describe('invalid credentials', () => {
    it('returns 401 when password is wrong', async () => {
      pool.query.mockResolvedValueOnce(await mockAdminRow());

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: ADMIN_USERNAME, password: 'wrong-password' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('returns 401 when username does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // no rows found

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'nobody', password: ADMIN_PASSWORD });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when username is missing from the request body', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ password: ADMIN_PASSWORD });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when password is missing from the request body', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: ADMIN_USERNAME });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when the request body is empty', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([[]]); // unknown user

      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'ghost', password: 'pass' });

      expect(res.status).toBe(401);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });
});

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────

describe('GET /api/auth/me', () => {
  describe('valid token', () => {
    it('returns 200 with the admin identity', async () => {
      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: ADMIN_USERNAME }],
      ]);

      const token = makeToken();

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id:       ADMIN_ID,
        username: ADMIN_USERNAME,
      });
    });

    it('does not expose password_hash in the response', async () => {
      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: ADMIN_USERNAME }],
      ]);

      const token = makeToken();

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain('password_hash');
    });
  });

  describe('missing or invalid token — Requirement 1.4 & 1.5', () => {
    it('returns 401 when Authorization header is absent', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when Authorization header has no Bearer prefix', async () => {
      const token = makeToken();

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', token); // missing "Bearer " prefix

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is an arbitrary invalid string', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.valid.jwt');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is signed with the wrong secret', async () => {
      const badToken = jwt.sign(
        { id: ADMIN_ID, username: ADMIN_USERNAME },
        'wrong-secret',
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${badToken}`);

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is expired', async () => {
      const expiredToken = jwt.sign(
        { id: ADMIN_ID, username: ADMIN_USERNAME },
        JWT_SECRET,
        { expiresIn: -1 } // already expired
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when the Bearer token value is an empty string', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer ');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });
});
