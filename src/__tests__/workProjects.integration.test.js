// src/__tests__/workProjects.integration.test.js
// Integration tests for work projects CRUD and slug lookup, and project media CRUD.
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 4.1, 4.2, 4.3, 4.7, 4.8, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6

'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');

// ─── Mock the db pool before any module that requires it is loaded ────────────
jest.mock('../../database/db', () => ({
  query:         jest.fn(),
  getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
}));

const pool = require('../../database/db');
const app  = require('../app');

// ─── Constants ────────────────────────────────────────────────────────────────

const JWT_SECRET = 'work-projects-test-secret';
const ADMIN_ID = 1;
const ADMIN_USERNAME = 'admin';

// Sample work project rows as returned by MySQL
const WORK_PROJECT_ROWS = [
  {
    id: 1,
    slug: 'portfolio-platform',
    title: 'Portfolio Platform',
    subheading: 'A full-stack portfolio CMS',
    description: 'Complete portfolio management system with admin interface',
    contribution_type: 'Full Product',
    tech_stack: JSON.stringify(['Node.js', 'Express', 'MySQL', 'React']),
    featured: 1,
    sort_order: 2,
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    slug: 'ecommerce-module',
    title: 'E-commerce Module',
    subheading: 'Payment integration module',
    description: 'Payment processing and cart management module',
    contribution_type: 'Feature Contribution',
    tech_stack: JSON.stringify(['JavaScript', 'Stripe API', 'Express']),
    featured: 0,
    sort_order: 1,
    created_at: '2024-01-02T00:00:00.000Z',
    updated_at: '2024-01-02T00:00:00.000Z',
  },
  {
    id: 3,
    slug: 'analytics-dashboard',
    title: 'Analytics Dashboard',
    subheading: 'Real-time analytics visualization',
    description: 'Dashboard for monitoring user engagement metrics',
    contribution_type: 'Worked On Module',
    tech_stack: JSON.stringify(['React', 'D3.js', 'WebSocket']),
    featured: 1,
    sort_order: 3,
    created_at: '2024-01-03T00:00:00.000Z',
    updated_at: '2024-01-03T00:00:00.000Z',
  },
];

// Sample project media rows
const PROJECT_MEDIA_ROWS = [
  {
    id: 1,
    work_project_id: 1,
    type: 'image',
    src: '/assets/images/portfolio-screenshot-1.png',
    alt: 'Portfolio platform homepage',
    sort_order: 1,
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    work_project_id: 1,
    type: 'video',
    src: '/assets/videos/portfolio-demo.mp4',
    alt: 'Portfolio platform demo video',
    sort_order: 2,
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 3,
    work_project_id: 2,
    type: 'image',
    src: '/assets/images/ecommerce-module.png',
    alt: 'E-commerce module interface',
    sort_order: 1,
    created_at: '2024-01-02T00:00:00.000Z',
    updated_at: '2024-01-02T00:00:00.000Z',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a valid signed JWT for the test admin.
 */
function makeToken(payload = { id: ADMIN_ID, username: ADMIN_USERNAME }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Parse JSON fields in work project rows (simulating workProjectService.parseJsonFields)
 */
function parseWorkProjectRows(rows) {
  return rows.map(row => {
    const parsed = { ...row };
    if (typeof parsed.tech_stack === 'string') {
      try {
        parsed.tech_stack = JSON.parse(parsed.tech_stack);
      } catch {}
    }
    return parsed;
  });
}

/**
 * Attach media to work projects (simulating workProjectService.attachMedia)
 */
function attachMediaToProjects(projects, mediaRows) {
  const mediaByProject = {};
  for (const row of mediaRows) {
    const pid = row.work_project_id;
    if (!mediaByProject[pid]) mediaByProject[pid] = [];
    mediaByProject[pid].push(row);
  }

  return projects.map(p => ({
    ...p,
    media: mediaByProject[p.id] ?? [],
  }));
}

/**
 * Return a mock pool.query result for a work_projects SELECT.
 */
function mockWorkProjectsSelect(rows = WORK_PROJECT_ROWS) {
  return [rows];
}

/**
 * Return a mock pool.query result for a project_media SELECT.
 */
function mockProjectMediaSelect(rows = PROJECT_MEDIA_ROWS) {
  return [rows];
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET  = JWT_SECRET;
  process.env.CORS_ORIGIN = '*';
});

// ─── GET /api/work-projects ─────────────────────────────────────────────────

describe('GET /api/work-projects', () => {
  describe('list returns work projects with media, ordered by sort_order ASC — Requirement 4.1', () => {
    it('returns 200 with an array of work projects', async () => {
      pool.query
        .mockResolvedValueOnce(mockWorkProjectsSelect()) // First call for work projects
        .mockResolvedValueOnce(mockProjectMediaSelect()); // Second call for media

      const res = await request(app).get('/api/work-projects');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(WORK_PROJECT_ROWS.length);
    });

    it('returns work projects ordered by sort_order ascending', async () => {
      // Note: WORK_PROJECT_ROWS are in sort_order: 2, 1, 3
      // After sorting in SQL, they should be: 1 (ecommerce-module), 2 (portfolio-platform), 3 (analytics-dashboard)
      const sortedRows = [...WORK_PROJECT_ROWS].sort((a, b) => a.sort_order - b.sort_order);
      pool.query
        .mockResolvedValueOnce([sortedRows]) // Sorted work projects
        .mockResolvedValueOnce(mockProjectMediaSelect()); // Media

      const res = await request(app).get('/api/work-projects');

      expect(res.status).toBe(200);
      
      // Check that the query includes ORDER BY sort_order ASC
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY sort_order ASC'),
        expect.any(Array)
      );
      
      // The returned array should be sorted by sort_order
      const sortedProjects = res.body;
      expect(sortedProjects[0].sort_order).toBe(1); // ecommerce-module
      expect(sortedProjects[1].sort_order).toBe(2); // portfolio-platform
      expect(sortedProjects[2].sort_order).toBe(3); // analytics-dashboard
    });

    it('attaches media items to each work project', async () => {
      pool.query
        .mockResolvedValueOnce(mockWorkProjectsSelect())
        .mockResolvedValueOnce(mockProjectMediaSelect());

      const res = await request(app).get('/api/work-projects');

      expect(res.status).toBe(200);
      
      // Check that each project has a media array
      res.body.forEach(project => {
        expect(Array.isArray(project.media)).toBe(true);
      });
      
      // Check specific project media counts
      const portfolioProject = res.body.find(p => p.slug === 'portfolio-platform');
      expect(portfolioProject.media.length).toBe(2); // Has 2 media items
      
      const ecommerceProject = res.body.find(p => p.slug === 'ecommerce-module');
      expect(ecommerceProject.media.length).toBe(1); // Has 1 media item
      
      const analyticsProject = res.body.find(p => p.slug === 'analytics-dashboard');
      expect(analyticsProject.media.length).toBe(0); // Has no media items
    });

    it('parses JSON fields (tech_stack) into arrays', async () => {
      pool.query
        .mockResolvedValueOnce(mockWorkProjectsSelect())
        .mockResolvedValueOnce(mockProjectMediaSelect());

      const res = await request(app).get('/api/work-projects');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body[0].tech_stack)).toBe(true);
      expect(res.body[0].tech_stack).toEqual(['Node.js', 'Express', 'MySQL', 'React']);
    });

    it('is a public route — no Authorization header required', async () => {
      pool.query
        .mockResolvedValueOnce(mockWorkProjectsSelect())
        .mockResolvedValueOnce(mockProjectMediaSelect());

      // Deliberately no .set('Authorization', ...) call
      const res = await request(app).get('/api/work-projects');

      expect(res.status).toBe(200);
    });
  });

  it('error response body has the shape { error: string } on database error', async () => {
    pool.query.mockRejectedValueOnce(new Error('Database connection failed'));

    const res = await request(app).get('/api/work-projects');

    expect(res.status).toBe(500);
    expect(Object.keys(res.body)).toEqual(['error']);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// ─── GET /api/work-projects/:slug ────────────────────────────────────────────

describe('GET /api/work-projects/:slug', () => {
  describe('successful lookup by slug', () => {
    it('returns 200 with the work project when found by slug', async () => {
      const projectRow = WORK_PROJECT_ROWS[0]; // portfolio-platform
      pool.query
        .mockResolvedValueOnce([[projectRow]]) // First call for work project
        .mockResolvedValueOnce([PROJECT_MEDIA_ROWS.filter(m => m.work_project_id === 1)]); // Media for project 1

      const res = await request(app).get('/api/work-projects/portfolio-platform');

      expect(res.status).toBe(200);
      expect(res.body.slug).toBe('portfolio-platform');
      expect(res.body.title).toBe('Portfolio Platform');
      expect(Array.isArray(res.body.media)).toBe(true);
      expect(res.body.media.length).toBe(2);
    });

    it('parses JSON fields in the returned work project', async () => {
      const projectRow = WORK_PROJECT_ROWS[0];
      pool.query
        .mockResolvedValueOnce([[projectRow]])
        .mockResolvedValueOnce([PROJECT_MEDIA_ROWS.filter(m => m.work_project_id === 1)]);

      const res = await request(app).get('/api/work-projects/portfolio-platform');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.tech_stack)).toBe(true);
      expect(res.body.tech_stack).toEqual(['Node.js', 'Express', 'MySQL', 'React']);
    });

    it('is a public route — no Authorization header required', async () => {
      const projectRow = WORK_PROJECT_ROWS[0];
      pool.query
        .mockResolvedValueOnce([[projectRow]])
        .mockResolvedValueOnce([PROJECT_MEDIA_ROWS.filter(m => m.work_project_id === 1)]);

      // Deliberately no .set('Authorization', ...) call
      const res = await request(app).get('/api/work-projects/portfolio-platform');

      expect(res.status).toBe(200);
    });
  });

  describe('non-existent slug returns 404 — Requirement 4.3', () => {
    it('returns 404 when slug does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // no rows found

      const res = await request(app).get('/api/work-projects/non-existent-slug');

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
    });

    it('error response body has the shape { error: string }', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const res = await request(app).get('/api/work-projects/non-existent-slug');

      expect(res.status).toBe(404);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  it('handles database errors with 500 status', async () => {
    pool.query.mockRejectedValueOnce(new Error('Database error'));

    const res = await request(app).get('/api/work-projects/portfolio-platform');

    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});

// ─── POST /api/work-projects ──────────────────────────────────────────────────

describe('POST /api/work-projects', () => {
  const validToken = makeToken();

  describe('valid request', () => {
    it('returns 201 with the created work project', async () => {
      const newProjectData = {
        slug: 'new-project',
        title: 'New Project',
        contribution_type: 'Full Product',
        subheading: 'A new project',
        description: 'Description of new project',
        tech_stack: ['JavaScript', 'TypeScript'],
        featured: 1, // MySQL tinyint(1)
        sort_order: 5,
      };

      // Mock sequence:
      // 1. Check for duplicate slug (none)
      // 2. INSERT new work project
      // 3. SELECT the new work project by slug
      // 4. SELECT media for the new project (empty)
      pool.query
        .mockResolvedValueOnce([[]]) // No duplicate slug
        .mockResolvedValueOnce([{ insertId: 4 }]) // INSERT success
        .mockResolvedValueOnce([[{ id: 4, ...newProjectData, tech_stack: JSON.stringify(newProjectData.tech_stack), featured: 1 }]]) // SELECT by slug
        .mockResolvedValueOnce([[]]); // No media

      const res = await request(app)
        .post('/api/work-projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newProjectData);

      expect(res.status).toBe(201);
      expect(res.body.slug).toBe('new-project');
      expect(res.body.title).toBe('New Project');
      expect(res.body.contribution_type).toBe('Full Product');
      expect(Array.isArray(res.body.tech_stack)).toBe(true);
      expect(res.body.tech_stack).toEqual(['JavaScript', 'TypeScript']);
      expect(res.body.featured).toBe(1); // MySQL tinyint(1), not converted to boolean
      expect(res.body.media).toEqual([]);
    });
  });

  describe('POST with invalid contribution_type returns 400 — Requirement 4.7', () => {
    it('returns 400 when contribution_type is invalid', async () => {
      const invalidData = {
        slug: 'invalid-project',
        title: 'Invalid Project',
        contribution_type: 'Invalid Type',
      };

      const res = await request(app)
        .post('/api/work-projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(invalidData);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error).toContain('contribution_type');
    });
  });

  describe('POST with duplicate slug returns 409 — Requirement 4.8', () => {
    it('returns 409 when slug already exists', async () => {
      const duplicateData = {
        slug: 'portfolio-platform', // Already exists
        title: 'Duplicate Project',
        contribution_type: 'Full Product',
      };

      // Mock duplicate check finding existing slug
      pool.query.mockResolvedValueOnce([[{ id: 1 }]]); // Slug exists

      const res = await request(app)
        .post('/api/work-projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(duplicateData);

      expect(res.status).toBe(409);
      expect(res.body).toHaveProperty('error');
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error).toContain('already exists');
    });
  });

  describe('authentication required', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .post('/api/work-projects')
        .send({
          slug: 'test-project',
          title: 'Test Project',
          contribution_type: 'Full Product',
        });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .post('/api/work-projects')
        .set('Authorization', 'Bearer invalid-token')
        .send({
          slug: 'test-project',
          title: 'Test Project',
          contribution_type: 'Full Product',
        });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });
  });
});

// ─── Project Media CRUD tests ────────────────────────────────────────────────

describe('Project Media CRUD', () => {
  const validToken = makeToken();

  describe('GET /api/work-projects/:workProjectId/media', () => {
    it('returns 200 with media items ordered by sort_order ASC — Requirement 5.1', async () => {
      const mediaForProject1 = PROJECT_MEDIA_ROWS.filter(m => m.work_project_id === 1);
      pool.query.mockResolvedValueOnce([mediaForProject1]);

      const res = await request(app).get('/api/work-projects/1/media');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
      expect(res.body[0].sort_order).toBe(1);
      expect(res.body[1].sort_order).toBe(2);
      
      // Check that query includes ORDER BY sort_order ASC
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY sort_order ASC'),
        expect.any(Array)
      );
    });

    it('is a public route — no Authorization header required', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const res = await request(app).get('/api/work-projects/1/media');

      expect(res.status).toBe(200);
    });
  });

  describe('POST /api/work-projects/:workProjectId/media', () => {
    describe('POST media to valid work project returns 201 — Requirement 5.2', () => {
      it('returns 201 with the created media item', async () => {
        const newMediaData = {
          type: 'image',
          src: '/assets/images/new-image.png',
          alt: 'New image',
          sort_order: 3,
        };

        // Mock sequence:
        // 1. Check parent work project exists
        // 2. INSERT new media item
        // 3. SELECT the new media item
        pool.query
          .mockResolvedValueOnce([[{ id: 1 }]]) // Parent exists
          .mockResolvedValueOnce([{ insertId: 4 }]) // INSERT success
          .mockResolvedValueOnce([[{ id: 4, work_project_id: 1, ...newMediaData }]]); // SELECT new item

        const res = await request(app)
          .post('/api/work-projects/1/media')
          .set('Authorization', `Bearer ${validToken}`)
          .send(newMediaData);

        expect(res.status).toBe(201);
        expect(res.body.type).toBe('image');
        expect(res.body.src).toBe('/assets/images/new-image.png');
        expect(res.body.alt).toBe('New image');
        expect(res.body.sort_order).toBe(3);
      });
    });

    describe('POST media to non-existent work project returns 404 — Requirement 5.6', () => {
      it('returns 404 when work project does not exist', async () => {
        const newMediaData = {
          type: 'image',
          src: '/assets/images/test.png',
          alt: 'Test image',
        };

        pool.query.mockResolvedValueOnce([[]]); // Parent not found

        const res = await request(app)
          .post('/api/work-projects/999/media')
          .set('Authorization', `Bearer ${validToken}`)
          .send(newMediaData);

        expect(res.status).toBe(404);
        expect(res.body).toHaveProperty('error');
        expect(res.body.error).toContain('not found');
      });
    });

    describe('invalid type returns 400 — Requirement 5.5', () => {
      it('returns 400 when type is invalid', async () => {
        const invalidMediaData = {
          type: 'invalid-type',
          src: '/assets/images/test.png',
          alt: 'Test image',
        };

        pool.query.mockResolvedValueOnce([[{ id: 1 }]]); // Parent exists

        const res = await request(app)
          .post('/api/work-projects/1/media')
          .set('Authorization', `Bearer ${validToken}`)
          .send(invalidMediaData);

        expect(res.status).toBe(400);
        expect(res.body).toHaveProperty('error');
        expect(res.body.error).toContain('media type');
      });
    });

    describe('authentication required', () => {
      it('returns 401 when no Authorization header is provided', async () => {
        const res = await request(app)
          .post('/api/work-projects/1/media')
          .send({
            type: 'image',
            src: '/assets/images/test.png',
            alt: 'Test image',
          });

        expect(res.status).toBe(401);
        expect(res.body).toHaveProperty('error');
      });
    });
  });

  describe('PUT /api/work-projects/:workProjectId/media/:mediaId', () => {
    it('returns 200 with updated media item', async () => {
      const updateData = {
        type: 'video',
        src: '/assets/videos/updated.mp4',
        alt: 'Updated video',
        sort_order: 5,
      };

      // Mock sequence:
      // 1. Check media exists and belongs to work project
      // 2. UPDATE media item
      // 3. SELECT updated media item
      pool.query
        .mockResolvedValueOnce([[{ id: 1, work_project_id: 1, type: 'image', src: '/assets/images/old.png' }]]) // Existing media
        .mockResolvedValueOnce([{ affectedRows: 1 }]) // UPDATE success
        .mockResolvedValueOnce([[{ id: 1, work_project_id: 1, ...updateData }]]); // SELECT updated

      const res = await request(app)
        .put('/api/work-projects/1/media/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.type).toBe('video');
      expect(res.body.src).toBe('/assets/videos/updated.mp4');
      expect(res.body.alt).toBe('Updated video');
      expect(res.body.sort_order).toBe(5);
    });

    it('returns 404 when media item does not exist', async () => {
      pool.query.mockResolvedValueOnce([[]]); // Media not found

      const res = await request(app)
        .put('/api/work-projects/1/media/999')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ type: 'image', src: '/assets/images/test.png' });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when type is invalid', async () => {
      pool.query.mockResolvedValueOnce([[{ id: 1, work_project_id: 1, type: 'image' }]]); // Existing media

      const res = await request(app)
        .put('/api/work-projects/1/media/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ type: 'invalid-type' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error).toContain('media type');
    });

    it('requires authentication', async () => {
      const res = await request(app)
        .put('/api/work-projects/1/media/1')
        .send({ type: 'image', src: '/assets/images/test.png' });

      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /api/work-projects/:workProjectId/media/:mediaId', () => {
    it('returns 204 on successful deletion', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]); // DELETE success

      const res = await request(app)
        .delete('/api/work-projects/1/media/1')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
    });

    it('returns 404 when media item does not exist', async () => {
      pool.query.mockResolvedValueOnce([{ affectedRows: 0 }]); // DELETE affected 0 rows

      const res = await request(app)
        .delete('/api/work-projects/1/media/999')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('requires authentication', async () => {
      const res = await request(app)
        .delete('/api/work-projects/1/media/1');

      expect(res.status).toBe(401);
    });
  });
});