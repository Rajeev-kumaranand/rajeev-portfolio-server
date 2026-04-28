// src/__tests__/techStack.integration.test.js
// Integration tests for the Tech Stack groups and items CRUD endpoints.
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8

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

const JWT_SECRET     = 'tech-stack-test-secret';
const ADMIN_ID       = 1;
const ADMIN_USERNAME = 'admin';

// Sample group rows as returned by MySQL
const GROUP_ROWS = [
  { id: 1, category: 'Frontend', sort_order: 1, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
  { id: 2, category: 'Backend',  sort_order: 2, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
  { id: 3, category: 'Database', sort_order: 3, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
];

// Sample item rows as returned by MySQL
const ITEM_ROWS = [
  { id: 1, group_id: 1, label: 'React',      icon: 'react',      sort_order: 1, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
  { id: 2, group_id: 1, label: 'TypeScript', icon: 'typescript', sort_order: 2, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
  { id: 3, group_id: 2, label: 'Node.js',    icon: 'nodejs',     sort_order: 1, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
  { id: 4, group_id: 2, label: 'Express',    icon: 'express',    sort_order: 2, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
  { id: 5, group_id: 3, label: 'MySQL',      icon: 'mysql',      sort_order: 1, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for the test admin. */
function makeToken(payload = { id: ADMIN_ID, username: ADMIN_USERNAME }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Mock the two-query sequence used by listGroups():
 *   1. SELECT * FROM tech_stack_groups ORDER BY sort_order ASC
 *   2. SELECT * FROM tech_stack_items WHERE group_id IN (?) ORDER BY sort_order ASC
 */
function mockListGroups(groups = GROUP_ROWS, items = ITEM_ROWS) {
  pool.query
    .mockResolvedValueOnce([groups])  // groups query
    .mockResolvedValueOnce([items]);  // items query
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET  = JWT_SECRET;
  process.env.CORS_ORIGIN = '*';
});

// ─── GET /api/tech-stack ──────────────────────────────────────────────────────

describe('GET /api/tech-stack', () => {
  describe('returns groups with nested items — Requirement 7.1', () => {
    it('returns 200 with an array of groups', async () => {
      mockListGroups();

      const res = await request(app).get('/api/tech-stack');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(GROUP_ROWS.length);
    });

    it('each group contains an items array', async () => {
      mockListGroups();

      const res = await request(app).get('/api/tech-stack');

      expect(res.status).toBe(200);
      res.body.forEach(group => {
        expect(Array.isArray(group.items)).toBe(true);
      });
    });

    it('items are nested under their correct parent group', async () => {
      mockListGroups();

      const res = await request(app).get('/api/tech-stack');

      expect(res.status).toBe(200);

      const frontend = res.body.find(g => g.category === 'Frontend');
      expect(frontend.items.length).toBe(2);
      expect(frontend.items.map(i => i.label)).toEqual(
        expect.arrayContaining(['React', 'TypeScript'])
      );

      const backend = res.body.find(g => g.category === 'Backend');
      expect(backend.items.length).toBe(2);
      expect(backend.items.map(i => i.label)).toEqual(
        expect.arrayContaining(['Node.js', 'Express'])
      );

      const database = res.body.find(g => g.category === 'Database');
      expect(database.items.length).toBe(1);
      expect(database.items[0].label).toBe('MySQL');
    });

    it('groups with no items have an empty items array', async () => {
      mockListGroups(GROUP_ROWS, []); // no items at all

      const res = await request(app).get('/api/tech-stack');

      expect(res.status).toBe(200);
      res.body.forEach(group => {
        expect(group.items).toEqual([]);
      });
    });

    it('returns an empty array when no groups exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // empty groups

      const res = await request(app).get('/api/tech-stack');

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('is a public route — no Authorization header required', async () => {
      mockListGroups();

      const res = await request(app).get('/api/tech-stack');

      expect(res.status).toBe(200);
    });
  });

  it('returns { error: string } on database error', async () => {
    pool.query.mockRejectedValueOnce(new Error('DB connection failed'));

    const res = await request(app).get('/api/tech-stack');

    expect(res.status).toBe(500);
    expect(Object.keys(res.body)).toEqual(['error']);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// ─── POST /api/tech-stack/groups ─────────────────────────────────────────────

describe('POST /api/tech-stack/groups', () => {
  const validToken = makeToken();

  describe('valid request — Requirement 7.2', () => {
    it('returns 201 with the created group', async () => {
      const newGroup = { category: 'DevOps', sort_order: 4 };
      const insertedRow = { id: 4, ...newGroup, created_at: '2025-01-01T00:00:00.000Z', updated_at: '2025-01-01T00:00:00.000Z' };

      pool.query
        .mockResolvedValueOnce([{ insertId: 4 }])    // INSERT
        .mockResolvedValueOnce([[insertedRow]]);       // SELECT by id

      const res = await request(app)
        .post('/api/tech-stack/groups')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newGroup);

      expect(res.status).toBe(201);
      expect(res.body.category).toBe('DevOps');
      expect(res.body.sort_order).toBe(4);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.items).toEqual([]);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .post('/api/tech-stack/groups')
        .send({ category: 'DevOps' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .post('/api/tech-stack/groups')
        .set('Authorization', 'Bearer bad-token')
        .send({ category: 'DevOps' });

      expect(res.status).toBe(401);
    });
  });
});

// ─── PUT /api/tech-stack/groups/:groupId ─────────────────────────────────────

describe('PUT /api/tech-stack/groups/:groupId', () => {
  const validToken = makeToken();

  describe('valid update — Requirement 7.3', () => {
    it('returns 200 with the updated group', async () => {
      const updateData = { category: 'Frontend Frameworks', sort_order: 10 };
      const updatedRow = { ...GROUP_ROWS[0], ...updateData };

      pool.query
        .mockResolvedValueOnce([[GROUP_ROWS[0]]])  // _findGroup (group exists)
        .mockResolvedValueOnce([{ affectedRows: 1 }]) // UPDATE
        .mockResolvedValueOnce([[updatedRow]]);        // SELECT by id

      const res = await request(app)
        .put('/api/tech-stack/groups/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.category).toBe('Frontend Frameworks');
      expect(res.body.sort_order).toBe(10);
    });
  });

  describe('non-existent groupId returns 404 — Requirement 7.8', () => {
    it('returns 404 when group does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // _findGroup returns nothing

      const res = await request(app)
        .put('/api/tech-stack/groups/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ category: 'Ghost' });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const res = await request(app)
        .put('/api/tech-stack/groups/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ category: 'Ghost' });

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .put('/api/tech-stack/groups/1')
        .send({ category: 'Updated' });

      expect(res.status).toBe(401);
    });
  });
});

// ─── DELETE /api/tech-stack/groups/:groupId ───────────────────────────────────

describe('DELETE /api/tech-stack/groups/:groupId', () => {
  const validToken = makeToken();

  describe('successful deletion cascades to items — Requirement 7.4', () => {
    it('returns 204 on successful deletion', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]); // DELETE group

      const res = await request(app)
        .delete('/api/tech-stack/groups/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
    });

    it('issues a single DELETE query (FK CASCADE handles items)', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

      await request(app)
        .delete('/api/tech-stack/groups/1')
        .set('Authorization', `Bearer ${validToken}`);

      // Only one query should be issued — the DB cascade removes items
      expect(pool.query).toHaveBeenCalledTimes(1);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM tech_stack_groups'),
        expect.any(Array)
      );
    });
  });

  describe('non-existent groupId returns 404 — Requirement 7.8', () => {
    it('returns 404 when group does not exist', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/tech-stack/groups/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

      const res = await request(app)
        .delete('/api/tech-stack/groups/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app).delete('/api/tech-stack/groups/1');

      expect(res.status).toBe(401);
    });
  });
});

// ─── POST /api/tech-stack/groups/:groupId/items ───────────────────────────────

describe('POST /api/tech-stack/groups/:groupId/items', () => {
  const validToken = makeToken();

  describe('valid request — Requirement 7.5', () => {
    it('returns 201 with the created item', async () => {
      const newItem = { label: 'Vue.js', icon: 'vuejs', sort_order: 3 };
      const insertedRow = { id: 6, group_id: 1, ...newItem, created_at: '2025-01-01T00:00:00.000Z', updated_at: '2025-01-01T00:00:00.000Z' };

      pool.query
        .mockResolvedValueOnce([[GROUP_ROWS[0]]])  // _findGroup (parent exists)
        .mockResolvedValueOnce([{ insertId: 6 }]) // INSERT
        .mockResolvedValueOnce([[insertedRow]]);   // SELECT by id

      const res = await request(app)
        .post('/api/tech-stack/groups/1/items')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newItem);

      expect(res.status).toBe(201);
      expect(res.body.label).toBe('Vue.js');
      expect(res.body.icon).toBe('vuejs');
      expect(res.body.group_id).toBe(1);
    });
  });

  describe('non-existent groupId returns 404 — Requirement 7.8', () => {
    it('returns 404 when parent group does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // _findGroup returns nothing

      const res = await request(app)
        .post('/api/tech-stack/groups/999/items')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ label: 'Ghost Item' });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .post('/api/tech-stack/groups/1/items')
        .send({ label: 'Vue.js' });

      expect(res.status).toBe(401);
    });
  });
});

// ─── PUT /api/tech-stack/groups/:groupId/items/:itemId ───────────────────────

describe('PUT /api/tech-stack/groups/:groupId/items/:itemId', () => {
  const validToken = makeToken();

  describe('valid update — Requirement 7.6', () => {
    it('returns 200 with the updated item', async () => {
      const updateData = { label: 'React 19', sort_order: 10 };
      const updatedRow = { ...ITEM_ROWS[0], ...updateData };

      pool.query
        .mockResolvedValueOnce([[GROUP_ROWS[0]]])  // _findGroup (group exists)
        .mockResolvedValueOnce([[ITEM_ROWS[0]]])   // _findItem (item exists)
        .mockResolvedValueOnce([{ affectedRows: 1 }]) // UPDATE
        .mockResolvedValueOnce([[updatedRow]]);        // SELECT by id

      const res = await request(app)
        .put('/api/tech-stack/groups/1/items/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('React 19');
      expect(res.body.sort_order).toBe(10);
    });
  });

  describe('non-existent groupId or itemId returns 404 — Requirement 7.8', () => {
    it('returns 404 when group does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // _findGroup returns nothing

      const res = await request(app)
        .put('/api/tech-stack/groups/999/items/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ label: 'Ghost' });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 404 when item does not exist in the group', async () => {
      pool.query
        .mockResolvedValueOnce([[GROUP_ROWS[0]]])  // _findGroup (group exists)
        .mockResolvedValueOnce([[]]); // _findItem returns nothing

      const res = await request(app)
        .put('/api/tech-stack/groups/1/items/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ label: 'Ghost' });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([[]]); // group not found

      const res = await request(app)
        .put('/api/tech-stack/groups/999/items/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ label: 'Ghost' });

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .put('/api/tech-stack/groups/1/items/1')
        .send({ label: 'Updated' });

      expect(res.status).toBe(401);
    });
  });
});

// ─── DELETE /api/tech-stack/groups/:groupId/items/:itemId ────────────────────

describe('DELETE /api/tech-stack/groups/:groupId/items/:itemId', () => {
  const validToken = makeToken();

  describe('successful deletion — Requirement 7.7', () => {
    it('returns 204 on successful deletion', async () => {
      pool.query
        .mockResolvedValueOnce([[GROUP_ROWS[0]]])      // _findGroup (group exists)
        .mockResolvedValueOnce([{ affectedRows: 1 }]); // DELETE item

      const res = await request(app)
        .delete('/api/tech-stack/groups/1/items/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
    });
  });

  describe('non-existent groupId or itemId returns 404 — Requirement 7.8', () => {
    it('returns 404 when group does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // _findGroup returns nothing

      const res = await request(app)
        .delete('/api/tech-stack/groups/999/items/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 404 when item does not exist in the group', async () => {
      pool.query
        .mockResolvedValueOnce([[GROUP_ROWS[0]]])      // _findGroup (group exists)
        .mockResolvedValueOnce([{ affectedRows: 0 }]); // DELETE affected 0 rows

      const res = await request(app)
        .delete('/api/tech-stack/groups/1/items/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([[]]); // group not found

      const res = await request(app)
        .delete('/api/tech-stack/groups/999/items/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app).delete('/api/tech-stack/groups/1/items/1');

      expect(res.status).toBe(401);
    });
  });
});
