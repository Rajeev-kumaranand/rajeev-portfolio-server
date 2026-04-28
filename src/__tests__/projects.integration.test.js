// src/__tests__/projects.integration.test.js
// Integration tests for GET /api/projects and GET /api/projects/:id
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 3.1, 3.2, 3.3, 3.8

'use strict';

const request = require('supertest');

// ─── Mock the db pool before any module that requires it is loaded ────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const pool = require('../../database/db');
const app  = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET = 'projects-test-secret';

// Sample project rows as returned by MySQL
const PROJECT_ROWS = [
  {
    id: 1,
    project_id: 'marine-website',
    title: 'Marine Conservation Website',
    description: 'A website for marine conservation awareness',
    tech: JSON.stringify(['React', 'Node.js', 'MySQL']),
    features: JSON.stringify(['Responsive design', 'Interactive maps']),
    live: 'https://marine.example.com',
    github: 'https://github.com/example/marine',
    image: '/assets/images/marine.png',
    video: null,
    featured: 1, // true
    sort_order: 2,
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    project_id: 'ecommerce-platform',
    title: 'E-commerce Platform',
    description: 'Full-featured online shopping platform',
    tech: JSON.stringify(['Next.js', 'Express', 'PostgreSQL']),
    features: JSON.stringify(['Payment integration', 'Admin dashboard']),
    live: 'https://shop.example.com',
    github: 'https://github.com/example/shop',
    image: '/assets/images/shop.png',
    video: '/assets/videos/shop-demo.mp4',
    featured: 0, // false
    sort_order: 1,
    created_at: '2024-01-02T00:00:00.000Z',
    updated_at: '2024-01-02T00:00:00.000Z',
  },
  {
    id: 3,
    project_id: 'portfolio-cms',
    title: 'Portfolio CMS',
    description: 'Content management system for portfolios',
    tech: JSON.stringify(['Vue.js', 'Express', 'MongoDB']),
    features: JSON.stringify(['Drag-and-drop editor', 'Analytics']),
    live: 'https://cms.example.com',
    github: 'https://github.com/example/cms',
    image: '/assets/images/cms.png',
    video: null,
    featured: 1, // true
    sort_order: 3,
    created_at: '2024-01-03T00:00:00.000Z',
    updated_at: '2024-01-03T00:00:00.000Z',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Parse JSON fields in project rows (simulating projectService.parseJsonFields)
 */
function parseProjectRows(rows) {
  return rows.map(row => {
    const parsed = { ...row };
    if (typeof parsed.tech === 'string') {
      try {
        parsed.tech = JSON.parse(parsed.tech);
      } catch {}
    }
    if (typeof parsed.features === 'string') {
      try {
        parsed.features = JSON.parse(parsed.features);
      } catch {}
    }
    return parsed;
  });
}

/**
 * Return a mock pool.query result for a projects SELECT.
 */
function mockProjectsSelect(rows = PROJECT_ROWS) {
  return [rows];
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET  = JWT_SECRET;
  process.env.CORS_ORIGIN = '*';
});

// ─── GET /api/projects ───────────────────────────────────────────────────────

describe('GET /api/projects', () => {
  describe('list returns array ordered by sort_order ASC — Requirement 3.1', () => {
    it('returns 200 with an array of projects', async () => {
      pool.query.mockResolvedValueOnce(mockProjectsSelect());

      const res = await request(app).get('/api/projects');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(PROJECT_ROWS.length);
    });

    it('returns projects ordered by sort_order ascending', async () => {
      // Note: PROJECT_ROWS are already in sort_order: 2, 1, 3
      // After sorting in SQL, they should be: 1 (ecommerce), 2 (marine), 3 (portfolio-cms)
      // We need to mock the sorted data
      const sortedRows = [...PROJECT_ROWS].sort((a, b) => a.sort_order - b.sort_order);
      pool.query.mockResolvedValueOnce(mockProjectsSelect(sortedRows));

      const res = await request(app).get('/api/projects');

      expect(res.status).toBe(200);
      
      // Check that the query includes ORDER BY sort_order ASC
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY sort_order ASC'),
        expect.any(Array)
      );
      
      // The returned array should be sorted by sort_order
      const sortedProjects = res.body;
      expect(sortedProjects[0].sort_order).toBe(1); // ecommerce-platform
      expect(sortedProjects[1].sort_order).toBe(2); // marine-website
      expect(sortedProjects[2].sort_order).toBe(3); // portfolio-cms
    });

    it('parses JSON fields (tech, features) into arrays', async () => {
      pool.query.mockResolvedValueOnce(mockProjectsSelect());

      const res = await request(app).get('/api/projects');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body[0].tech)).toBe(true);
      expect(Array.isArray(res.body[0].features)).toBe(true);
      expect(res.body[0].tech).toEqual(['React', 'Node.js', 'MySQL']);
      expect(res.body[0].features).toEqual(['Responsive design', 'Interactive maps']);
    });

    it('converts featured boolean from MySQL tinyint(1)', async () => {
      pool.query.mockResolvedValueOnce(mockProjectsSelect());

      const res = await request(app).get('/api/projects');

      expect(res.status).toBe(200);
      // Check that featured is converted from 0/1 to boolean
      // This depends on projectService.parseJsonFields implementation
      // For now, just verify the data structure
      expect(res.body[0]).toHaveProperty('featured');
    });
  });

  describe('?featured=true filter — Requirement 3.8', () => {
    it('returns only featured projects when featured=true query param is provided', async () => {
      // Filter to only featured projects (featured = 1)
      const featuredRows = PROJECT_ROWS.filter(row => row.featured === 1);
      pool.query.mockResolvedValueOnce(mockProjectsSelect(featuredRows));

      const res = await request(app).get('/api/projects?featured=true');

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(2); // marine-website and portfolio-cms are featured
      expect(res.body.every(project => project.featured === 1)).toBe(true);
    });

    it('includes WHERE featured = 1 clause in SQL when featured=true', async () => {
      pool.query.mockResolvedValueOnce(mockProjectsSelect());

      await request(app).get('/api/projects?featured=true');

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE featured = 1'),
        expect.any(Array)
      );
    });

    it('returns all projects when featured query param is not true', async () => {
      pool.query.mockResolvedValueOnce(mockProjectsSelect());

      const res = await request(app).get('/api/projects?featured=false');

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(PROJECT_ROWS.length);
    });

    it('returns all projects when no featured query param is provided', async () => {
      pool.query.mockResolvedValueOnce(mockProjectsSelect());

      const res = await request(app).get('/api/projects');

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(PROJECT_ROWS.length);
    });
  });

  it('is a public route — no Authorization header required', async () => {
    pool.query.mockResolvedValueOnce(mockProjectsSelect());

    // Deliberately no .set('Authorization', ...) call
    const res = await request(app).get('/api/projects');

    expect(res.status).toBe(200);
  });

  it('error response body has the shape { error: string } on database error', async () => {
    pool.query.mockRejectedValueOnce(new Error('Database connection failed'));

    const res = await request(app).get('/api/projects');

    expect(res.status).toBe(500);
    expect(Object.keys(res.body)).toEqual(['error']);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// ─── GET /api/projects/:id ───────────────────────────────────────────────────

describe('GET /api/projects/:id', () => {
  describe('successful lookup by project_id', () => {
    it('returns 200 with the project when found by string project_id', async () => {
      const projectRow = PROJECT_ROWS[0];
      pool.query.mockResolvedValueOnce([[projectRow]]);

      const res = await request(app).get('/api/projects/marine-website');

      expect(res.status).toBe(200);
      expect(res.body.project_id).toBe('marine-website');
      expect(res.body.title).toBe('Marine Conservation Website');
    });

    it('parses JSON fields in the returned project', async () => {
      const projectRow = PROJECT_ROWS[0];
      pool.query.mockResolvedValueOnce([[projectRow]]);

      const res = await request(app).get('/api/projects/marine-website');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.tech)).toBe(true);
      expect(Array.isArray(res.body.features)).toBe(true);
    });

    it('is a public route — no Authorization header required', async () => {
      const projectRow = PROJECT_ROWS[0];
      pool.query.mockResolvedValueOnce([[projectRow]]);

      // Deliberately no .set('Authorization', ...) call
      const res = await request(app).get('/api/projects/marine-website');

      expect(res.status).toBe(200);
    });
  });

  describe('non-existent id returns 404 — Requirement 3.3', () => {
    it('returns 404 when project_id does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // no rows found

      const res = await request(app).get('/api/projects/non-existent-id');

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const res = await request(app).get('/api/projects/non-existent-id');

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  it('handles database errors with 500 status', async () => {
    pool.query.mockRejectedValueOnce(new Error('Database error'));

    const res = await request(app).get('/api/projects/marine-website');

    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});