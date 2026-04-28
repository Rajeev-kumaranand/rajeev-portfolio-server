// src/__tests__/contact.integration.test.js
// Integration tests for the Contact endpoints.
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8

'use strict';

const request = require('supertest');
const jwt     = require('jsonwebtoken');

// ─── Mock the db pool before any module that requires it is loaded ────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const pool = require('../../database/db');
const app  = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET     = 'contact-test-secret';
const ADMIN_ID       = 1;
const ADMIN_USERNAME = 'admin';

// Sample contact message rows as returned by MySQL (ordered by created_at DESC)
const MESSAGE_ROWS = [
  {
    id: 3,
    name: 'Charlie',
    email: 'charlie@example.com',
    subject: 'Third message',
    message: 'Hello from Charlie',
    created_at: '2024-03-01T10:00:00.000Z',
  },
  {
    id: 2,
    name: 'Bob',
    email: 'bob@example.com',
    subject: 'Second message',
    message: 'Hello from Bob',
    created_at: '2024-02-01T10:00:00.000Z',
  },
  {
    id: 1,
    name: 'Alice',
    email: 'alice@example.com',
    subject: 'First message',
    message: 'Hello from Alice',
    created_at: '2024-01-01T10:00:00.000Z',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for the test admin. */
function makeToken(payload = { id: ADMIN_ID, username: ADMIN_USERNAME }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET  = JWT_SECRET;
  process.env.CORS_ORIGIN = '*';
});

// ─── POST /api/contact ────────────────────────────────────────────────────────

describe('POST /api/contact', () => {
  describe('valid submission returns 201 — Requirements 9.1, 9.2', () => {
    it('returns 201 with a confirmation message', async () => {
      pool.query.mockResolvedValueOnce([{ insertId: 4 }]);

      const res = await request(app)
        .post('/api/contact')
        .send({
          name:    'Dave',
          email:   'dave@example.com',
          subject: 'Inquiry',
          message: 'I would like to get in touch.',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('message');
      expect(typeof res.body.message).toBe('string');
      expect(res.body.message.length).toBeGreaterThan(0);
    });

    it('returns 201 when subject is omitted (optional field)', async () => {
      pool.query.mockResolvedValueOnce([{ insertId: 5 }]);

      const res = await request(app)
        .post('/api/contact')
        .send({
          name:    'Eve',
          email:   'eve@example.com',
          message: 'No subject here.',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('message');
    });

    it('is a public route — no Authorization header required', async () => {
      pool.query.mockResolvedValueOnce([{ insertId: 6 }]);

      const res = await request(app)
        .post('/api/contact')
        .send({
          name:    'Frank',
          email:   'frank@example.com',
          message: 'Public submission.',
        });

      expect(res.status).toBe(201);
    });
  });

  describe('invalid name returns 400 — Requirement 9.3', () => {
    it('returns 400 when name is an empty string', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: '', email: 'test@example.com', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('returns 400 when name is whitespace only', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: '   ', email: 'test@example.com', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when name exceeds 100 characters', async () => {
      const longName = 'A'.repeat(101);

      const res = await request(app)
        .post('/api/contact')
        .send({ name: longName, email: 'test@example.com', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ email: 'test@example.com', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: '', email: 'test@example.com', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('invalid email returns 400 — Requirement 9.4', () => {
    it('returns 400 when email is missing @', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'notanemail', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when email has no domain', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'user@', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when email is an empty string', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: '', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when email is missing', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'bad-email', message: 'Hello' });

      expect(res.status).toBe(400);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('invalid message returns 400 — Requirement 9.5', () => {
    it('returns 400 when message is an empty string', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'test@example.com', message: '' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when message is whitespace only', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'test@example.com', message: '   ' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when message exceeds 2000 characters', async () => {
      const longMessage = 'A'.repeat(2001);

      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'test@example.com', message: longMessage });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when message is missing', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'test@example.com' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const res = await request(app)
        .post('/api/contact')
        .send({ name: 'Test', email: 'test@example.com', message: '' });

      expect(res.status).toBe(400);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  it('accepts a message exactly 100 chars for name (boundary)', async () => {
    pool.query.mockResolvedValueOnce([{ insertId: 7 }]);

    const exactName = 'A'.repeat(100);

    const res = await request(app)
      .post('/api/contact')
      .send({ name: exactName, email: 'test@example.com', message: 'Hello' });

    expect(res.status).toBe(201);
  });

  it('accepts a message exactly 2000 chars (boundary)', async () => {
    pool.query.mockResolvedValueOnce([{ insertId: 8 }]);

    const exactMessage = 'A'.repeat(2000);

    const res = await request(app)
      .post('/api/contact')
      .send({ name: 'Test', email: 'test@example.com', message: exactMessage });

    expect(res.status).toBe(201);
  });
});

// ─── GET /api/contact ─────────────────────────────────────────────────────────

describe('GET /api/contact', () => {
  const validToken = makeToken();

  describe('protected GET returns messages ordered by created_at DESC — Requirements 9.6', () => {
    it('returns 200 with an array of messages', async () => {
      pool.query.mockResolvedValueOnce([MESSAGE_ROWS]);

      const res = await request(app)
        .get('/api/contact')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(MESSAGE_ROWS.length);
    });

    it('returns messages ordered by created_at descending', async () => {
      pool.query.mockResolvedValueOnce([MESSAGE_ROWS]);

      const res = await request(app)
        .get('/api/contact')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY created_at DESC')
      );
      // MESSAGE_ROWS are already in DESC order: id 3, 2, 1
      expect(res.body[0].id).toBe(3);
      expect(res.body[1].id).toBe(2);
      expect(res.body[2].id).toBe(1);
    });

    it('returns messages with all expected fields', async () => {
      pool.query.mockResolvedValueOnce([MESSAGE_ROWS]);

      const res = await request(app)
        .get('/api/contact')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      const msg = res.body[0];
      expect(msg).toHaveProperty('id');
      expect(msg).toHaveProperty('name');
      expect(msg).toHaveProperty('email');
      expect(msg).toHaveProperty('subject');
      expect(msg).toHaveProperty('message');
      expect(msg).toHaveProperty('created_at');
    });

    it('returns an empty array when no messages exist', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const res = await request(app)
        .get('/api/contact')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app).get('/api/contact');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .get('/api/contact')
        .set('Authorization', 'Bearer bad-token');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is expired', async () => {
      const expiredToken = jwt.sign(
        { id: ADMIN_ID, username: ADMIN_USERNAME },
        JWT_SECRET,
        { expiresIn: -1 }
      );

      const res = await request(app)
        .get('/api/contact')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const res = await request(app).get('/api/contact');

      expect(res.status).toBe(401);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  it('returns { error: string } on database error', async () => {
    pool.query.mockRejectedValueOnce(new Error('DB connection failed'));

    const res = await request(app)
      .get('/api/contact')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(500);
    expect(Object.keys(res.body)).toEqual(['error']);
    expect(typeof res.body.error).toBe('string');
  });
});

// ─── DELETE /api/contact/:id ──────────────────────────────────────────────────

describe('DELETE /api/contact/:id', () => {
  const validToken = makeToken();

  describe('successful deletion — Requirement 9.7', () => {
    it('returns 204 on successful deletion', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

      const res = await request(app)
        .delete('/api/contact/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
    });
  });

  describe('DELETE on non-existent id returns 404 — Requirement 9.8', () => {
    it('returns 404 when message does not exist', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/contact/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/contact/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app).delete('/api/contact/1');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .delete('/api/contact/1')
        .set('Authorization', 'Bearer bad-token');

      expect(res.status).toBe(401);
    });
  });
});
