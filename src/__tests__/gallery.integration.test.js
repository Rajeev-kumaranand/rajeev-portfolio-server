// src/__tests__/gallery.integration.test.js
// Integration tests for the Gallery CRUD endpoints.
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6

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

const JWT_SECRET     = 'gallery-test-secret';
const ADMIN_ID       = 1;
const ADMIN_USERNAME = 'admin';

// Sample gallery rows as returned by MySQL
const GALLERY_ROWS = [
  {
    id: 1,
    type: 'image',
    src: '/assets/images/photo-1.jpg',
    alt: 'Photo one',
    caption: 'First photo',
    sort_order: 1,
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    type: 'video',
    src: '/assets/videos/clip-1.mp4',
    alt: 'Clip one',
    caption: null,
    sort_order: 2,
    created_at: '2024-01-02T00:00:00.000Z',
    updated_at: '2024-01-02T00:00:00.000Z',
  },
  {
    id: 3,
    type: 'image',
    src: '/assets/images/photo-2.jpg',
    alt: 'Photo two',
    caption: 'Second photo',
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

// ─── GET /api/gallery ─────────────────────────────────────────────────────────

describe('GET /api/gallery', () => {
  describe('list returns items ordered by sort_order ASC — Requirement 8.1', () => {
    it('returns 200 with an array of gallery items', async () => {
      pool.query.mockResolvedValueOnce([GALLERY_ROWS]);

      const res = await request(app).get('/api/gallery');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(GALLERY_ROWS.length);
    });

    it('returns items ordered by sort_order ascending', async () => {
      const sortedRows = [...GALLERY_ROWS].sort((a, b) => a.sort_order - b.sort_order);
      pool.query.mockResolvedValueOnce([sortedRows]);

      const res = await request(app).get('/api/gallery');

      expect(res.status).toBe(200);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY sort_order ASC')
      );
      expect(res.body[0].sort_order).toBe(1);
      expect(res.body[1].sort_order).toBe(2);
      expect(res.body[2].sort_order).toBe(3);
    });

    it('returns items with all expected fields', async () => {
      pool.query.mockResolvedValueOnce([GALLERY_ROWS]);

      const res = await request(app).get('/api/gallery');

      expect(res.status).toBe(200);
      const item = res.body[0];
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('type');
      expect(item).toHaveProperty('src');
      expect(item).toHaveProperty('alt');
      expect(item).toHaveProperty('caption');
      expect(item).toHaveProperty('sort_order');
    });

    it('returns null for optional fields when not set', async () => {
      pool.query.mockResolvedValueOnce([GALLERY_ROWS]);

      const res = await request(app).get('/api/gallery');

      expect(res.status).toBe(200);
      const videoItem = res.body.find(r => r.id === 2);
      expect(videoItem.caption).toBeNull();
    });

    it('is a public route — no Authorization header required', async () => {
      pool.query.mockResolvedValueOnce([GALLERY_ROWS]);

      const res = await request(app).get('/api/gallery');

      expect(res.status).toBe(200);
    });

    it('returns an empty array when no items exist', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const res = await request(app).get('/api/gallery');

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  it('returns { error: string } on database error', async () => {
    pool.query.mockRejectedValueOnce(new Error('DB connection failed'));

    const res = await request(app).get('/api/gallery');

    expect(res.status).toBe(500);
    expect(Object.keys(res.body)).toEqual(['error']);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// ─── POST /api/gallery ────────────────────────────────────────────────────────

describe('POST /api/gallery', () => {
  const validToken = makeToken();

  describe('valid request — Requirement 8.2', () => {
    it('returns 201 with the created gallery item (type: image)', async () => {
      const newItem = {
        type: 'image',
        src: '/assets/images/new-photo.jpg',
        alt: 'New photo',
        caption: 'A new photo',
        sort_order: 4,
      };
      const insertedRow = { id: 4, ...newItem, created_at: '2025-01-01T00:00:00.000Z', updated_at: '2025-01-01T00:00:00.000Z' };

      pool.query
        .mockResolvedValueOnce([{ insertId: 4 }])   // INSERT
        .mockResolvedValueOnce([[insertedRow]]);      // SELECT by id

      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newItem);

      expect(res.status).toBe(201);
      expect(res.body.type).toBe('image');
      expect(res.body.src).toBe('/assets/images/new-photo.jpg');
      expect(res.body.alt).toBe('New photo');
      expect(res.body.caption).toBe('A new photo');
    });

    it('returns 201 with the created gallery item (type: video)', async () => {
      const newItem = {
        type: 'video',
        src: '/assets/videos/new-clip.mp4',
        alt: 'New clip',
        sort_order: 5,
      };
      const insertedRow = { id: 5, ...newItem, caption: null, created_at: '2025-01-01T00:00:00.000Z', updated_at: '2025-01-01T00:00:00.000Z' };

      pool.query
        .mockResolvedValueOnce([{ insertId: 5 }])
        .mockResolvedValueOnce([[insertedRow]]);

      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newItem);

      expect(res.status).toBe(201);
      expect(res.body.type).toBe('video');
    });
  });

  describe('POST with invalid type returns 400 — Requirement 8.5', () => {
    it('returns 400 when type is an unrecognised string', async () => {
      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ type: 'audio', src: '/assets/audio/clip.mp3', alt: 'Audio clip' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('returns 400 when type is missing', async () => {
      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ src: '/assets/images/photo.jpg', alt: 'Photo' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when type is null', async () => {
      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ type: null, src: '/assets/images/photo.jpg', alt: 'Photo' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when type is a number', async () => {
      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ type: 1, src: '/assets/images/photo.jpg', alt: 'Photo' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ type: 'document', src: '/assets/docs/file.pdf', alt: 'Doc' });

      expect(res.status).toBe(400);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .post('/api/gallery')
        .send({ type: 'image', src: '/assets/images/photo.jpg', alt: 'Photo' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .post('/api/gallery')
        .set('Authorization', 'Bearer bad-token')
        .send({ type: 'image', src: '/assets/images/photo.jpg', alt: 'Photo' });

      expect(res.status).toBe(401);
    });
  });
});

// ─── PUT /api/gallery/:id ─────────────────────────────────────────────────────

describe('PUT /api/gallery/:id', () => {
  const validToken = makeToken();

  describe('valid update — Requirement 8.3', () => {
    it('returns 200 with the updated gallery item', async () => {
      const updateData = { alt: 'Updated alt text', sort_order: 10 };
      const updatedRow = { ...GALLERY_ROWS[0], ...updateData };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])  // UPDATE
        .mockResolvedValueOnce([[updatedRow]]);          // SELECT by id

      const res = await request(app)
        .put('/api/gallery/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.alt).toBe('Updated alt text');
      expect(res.body.sort_order).toBe(10);
    });

    it('updates type to a valid value', async () => {
      const updateData = { type: 'video' };
      const updatedRow = { ...GALLERY_ROWS[0], type: 'video' };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[updatedRow]]);

      const res = await request(app)
        .put('/api/gallery/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.type).toBe('video');
    });
  });

  describe('PUT on non-existent id returns 404 — Requirement 8.6', () => {
    it('returns 404 when gallery item does not exist', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .put('/api/gallery/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ alt: 'Ghost' });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .put('/api/gallery/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ alt: 'Ghost' });

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('PUT with invalid type returns 400 — Requirement 8.5', () => {
    it('returns 400 when type is not "image" or "video"', async () => {
      const res = await request(app)
        .put('/api/gallery/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ type: 'gif' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .put('/api/gallery/1')
        .send({ alt: 'Updated' });

      expect(res.status).toBe(401);
    });
  });
});

// ─── DELETE /api/gallery/:id ──────────────────────────────────────────────────

describe('DELETE /api/gallery/:id', () => {
  const validToken = makeToken();

  describe('successful deletion — Requirement 8.4', () => {
    it('returns 204 on successful deletion', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

      const res = await request(app)
        .delete('/api/gallery/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
    });
  });

  describe('DELETE on non-existent id returns 404 — Requirement 8.6', () => {
    it('returns 404 when gallery item does not exist', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/gallery/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/gallery/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app).delete('/api/gallery/1');

      expect(res.status).toBe(401);
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .delete('/api/gallery/1')
        .set('Authorization', 'Bearer bad-token');

      expect(res.status).toBe(401);
    });
  });
});
