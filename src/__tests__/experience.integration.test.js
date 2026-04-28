// src/__tests__/experience.integration.test.js
// Integration tests for the Experience CRUD endpoints.
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6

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

const JWT_SECRET     = 'experience-test-secret';
const ADMIN_ID       = 1;
const ADMIN_USERNAME = 'admin';

// Sample experience rows as returned by MySQL
const EXPERIENCE_ROWS = [
  {
    id: 1,
    company: 'Acme Corp',
    role: 'Software Engineer',
    type: 'Full-time',
    duration: 'Jan 2023 - Dec 2023',
    description: 'Built scalable microservices',
    highlights: JSON.stringify(['Led team of 3', 'Reduced latency by 40%']),
    sort_order: 1,
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    company: 'Beta Inc',
    role: 'Frontend Developer',
    type: 'Internship',
    duration: 'May 2022 - Aug 2022',
    description: 'Developed React components',
    highlights: JSON.stringify(['Shipped 5 features', 'Improved test coverage']),
    sort_order: 2,
    created_at: '2024-01-02T00:00:00.000Z',
    updated_at: '2024-01-02T00:00:00.000Z',
  },
  {
    id: 3,
    company: 'Gamma Ltd',
    role: 'Backend Developer',
    type: 'Contract',
    duration: 'Mar 2024 - Present',
    description: 'Maintained Node.js APIs',
    highlights: null,
    sort_order: 3,
    created_at: '2024-01-03T00:00:00.000Z',
    updated_at: '2024-01-03T00:00:00.000Z',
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

// ─── GET /api/experience ──────────────────────────────────────────────────────

describe('GET /api/experience', () => {
  describe('list returns records ordered by sort_order ASC — Requirement 6.1', () => {
    it('returns 200 with an array of experience records', async () => {
      pool.query.mockResolvedValueOnce([EXPERIENCE_ROWS]);

      const res = await request(app).get('/api/experience');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(EXPERIENCE_ROWS.length);
    });

    it('returns records ordered by sort_order ascending', async () => {
      const sortedRows = [...EXPERIENCE_ROWS].sort((a, b) => a.sort_order - b.sort_order);
      pool.query.mockResolvedValueOnce([sortedRows]);

      const res = await request(app).get('/api/experience');

      expect(res.status).toBe(200);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY sort_order ASC')
      );
      expect(res.body[0].sort_order).toBe(1);
      expect(res.body[1].sort_order).toBe(2);
      expect(res.body[2].sort_order).toBe(3);
    });

    it('parses highlights JSON strings into arrays', async () => {
      pool.query.mockResolvedValueOnce([EXPERIENCE_ROWS]);

      const res = await request(app).get('/api/experience');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body[0].highlights)).toBe(true);
      expect(res.body[0].highlights).toEqual(['Led team of 3', 'Reduced latency by 40%']);
    });

    it('returns null for highlights when not set', async () => {
      pool.query.mockResolvedValueOnce([EXPERIENCE_ROWS]);

      const res = await request(app).get('/api/experience');

      expect(res.status).toBe(200);
      const noHighlights = res.body.find(r => r.id === 3);
      expect(noHighlights.highlights).toBeNull();
    });

    it('is a public route — no Authorization header required', async () => {
      pool.query.mockResolvedValueOnce([EXPERIENCE_ROWS]);

      const res = await request(app).get('/api/experience');

      expect(res.status).toBe(200);
    });

    it('returns an empty array when no records exist', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const res = await request(app).get('/api/experience');

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  it('returns { error: string } on database error', async () => {
    pool.query.mockRejectedValueOnce(new Error('DB connection failed'));

    const res = await request(app).get('/api/experience');

    expect(res.status).toBe(500);
    expect(Object.keys(res.body)).toEqual(['error']);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// ─── POST /api/experience ─────────────────────────────────────────────────────

describe('POST /api/experience', () => {
  const validToken = makeToken();

  describe('valid request — Requirement 6.2', () => {
    it('returns 201 with the created experience record', async () => {
      const newData = {
        company: 'New Corp',
        role: 'Senior Engineer',
        type: 'Full-time',
        duration: 'Jan 2025 - Present',
        description: 'Leading backend development',
        highlights: ['Architected new system', 'Mentored juniors'],
        sort_order: 4,
      };

      const insertedRow = {
        id: 4,
        ...newData,
        highlights: JSON.stringify(newData.highlights),
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
      };

      pool.query
        .mockResolvedValueOnce([{ insertId: 4 }])       // INSERT
        .mockResolvedValueOnce([[insertedRow]]);          // SELECT by id

      const res = await request(app)
        .post('/api/experience')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newData);

      expect(res.status).toBe(201);
      expect(res.body.company).toBe('New Corp');
      expect(res.body.role).toBe('Senior Engineer');
      expect(Array.isArray(res.body.highlights)).toBe(true);
      expect(res.body.highlights).toEqual(['Architected new system', 'Mentored juniors']);
    });

    it('creates a record with null highlights when not provided', async () => {
      const newData = { company: 'Minimal Corp', role: 'Developer' };
      const insertedRow = {
        id: 5,
        ...newData,
        type: null,
        duration: null,
        description: null,
        highlights: null,
        sort_order: 0,
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
      };

      pool.query
        .mockResolvedValueOnce([{ insertId: 5 }])
        .mockResolvedValueOnce([[insertedRow]]);

      const res = await request(app)
        .post('/api/experience')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newData);

      expect(res.status).toBe(201);
      expect(res.body.highlights).toBeNull();
    });
  });

  describe('POST with invalid highlights returns 400 — Requirement 6.5', () => {
    it('returns 400 when highlights is a plain string', async () => {
      const res = await request(app)
        .post('/api/experience')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ company: 'Corp', role: 'Dev', highlights: 'not an array' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('returns 400 when highlights is an array of non-strings', async () => {
      const res = await request(app)
        .post('/api/experience')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ company: 'Corp', role: 'Dev', highlights: [1, 2, 3] });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when highlights is an object', async () => {
      const res = await request(app)
        .post('/api/experience')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ company: 'Corp', role: 'Dev', highlights: { key: 'value' } });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const res = await request(app)
        .post('/api/experience')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ company: 'Corp', role: 'Dev', highlights: 42 });

      expect(res.status).toBe(400);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .post('/api/experience')
        .send({ company: 'Corp', role: 'Dev' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .post('/api/experience')
        .set('Authorization', 'Bearer invalid-token')
        .send({ company: 'Corp', role: 'Dev' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });
  });
});

// ─── PUT /api/experience/:id ──────────────────────────────────────────────────

describe('PUT /api/experience/:id', () => {
  const validToken = makeToken();

  describe('valid update — Requirement 6.3', () => {
    it('returns 200 with the updated experience record', async () => {
      const updateData = { role: 'Lead Engineer', sort_order: 5 };
      const updatedRow = {
        ...EXPERIENCE_ROWS[0],
        role: 'Lead Engineer',
        sort_order: 5,
        highlights: JSON.stringify(['Led team of 3', 'Reduced latency by 40%']),
      };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])   // UPDATE
        .mockResolvedValueOnce([[updatedRow]]);           // SELECT by id

      const res = await request(app)
        .put('/api/experience/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.role).toBe('Lead Engineer');
      expect(res.body.sort_order).toBe(5);
    });

    it('updates highlights to a valid string array', async () => {
      const updateData = { highlights: ['New highlight'] };
      const updatedRow = {
        ...EXPERIENCE_ROWS[0],
        highlights: JSON.stringify(['New highlight']),
      };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[updatedRow]]);

      const res = await request(app)
        .put('/api/experience/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.highlights)).toBe(true);
      expect(res.body.highlights).toEqual(['New highlight']);
    });
  });

  describe('PUT on non-existent id returns 404 — Requirement 6.6', () => {
    it('returns 404 when experience record does not exist', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]); // UPDATE affected 0 rows

      const res = await request(app)
        .put('/api/experience/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ role: 'Ghost' });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .put('/api/experience/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ role: 'Ghost' });

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('PUT with invalid highlights returns 400 — Requirement 6.5', () => {
    it('returns 400 when highlights is not an array of strings', async () => {
      const res = await request(app)
        .put('/api/experience/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ highlights: 'not an array' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .put('/api/experience/1')
        .send({ role: 'Dev' });

      expect(res.status).toBe(401);
    });
  });
});

// ─── DELETE /api/experience/:id ───────────────────────────────────────────────

describe('DELETE /api/experience/:id', () => {
  const validToken = makeToken();

  describe('successful deletion — Requirement 6.4', () => {
    it('returns 204 on successful deletion', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

      const res = await request(app)
        .delete('/api/experience/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
    });
  });

  describe('DELETE on non-existent id returns 404 — Requirement 6.6', () => {
    it('returns 404 when experience record does not exist', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/experience/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/experience/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app).delete('/api/experience/1');

      expect(res.status).toBe(401);
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .delete('/api/experience/1')
        .set('Authorization', 'Bearer bad-token');

      expect(res.status).toBe(401);
    });
  });
});
