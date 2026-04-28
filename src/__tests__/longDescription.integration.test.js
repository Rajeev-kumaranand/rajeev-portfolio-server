// src/__tests__/longDescription.integration.test.js
// Integration tests for long_description field handling in projects and work projects.
// Verifies that API controllers properly pass long_description through to the service layer
// and that it is persisted and returned in API responses.
//
// Requirements: Bug 2.15 - Long-form content field persistence and retrieval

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

const JWT_SECRET = 'long-description-test-secret';
const ADMIN_ID = 1;
const ADMIN_USERNAME = 'admin';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a valid signed JWT for the test admin.
 */
function makeToken(payload = { id: ADMIN_ID, username: ADMIN_USERNAME }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET  = JWT_SECRET;
  process.env.CORS_ORIGIN = '*';
});

// ─── Projects long_description tests ─────────────────────────────────────────

describe('Projects API - long_description field handling', () => {
  const validToken = makeToken();

  describe('POST /api/projects - create with long_description', () => {
    it('accepts and persists long_description field', async () => {
      const newProjectData = {
        project_id: 'test-project',
        title: 'Test Project',
        tech: ['JavaScript', 'Node.js'],
        description: 'Short description',
        long_description: 'This is a detailed long-form description with architecture notes, implementation details, and comprehensive project writeup.',
        features: ['Feature 1', 'Feature 2'],
        live: 'https://example.com',
        github: 'https://github.com/test/project',
        image: '/assets/images/test.png',
        video: '/assets/videos/test.mp4',
        featured: true,
        sort_order: 1,
      };

      // Mock sequence:
      // 1. INSERT new project
      // 2. SELECT the new project by project_id
      pool.query
        .mockResolvedValueOnce([{ insertId: 1 }]) // INSERT success
        .mockResolvedValueOnce([[{
          id: 1,
          ...newProjectData,
          tech: JSON.stringify(newProjectData.tech),
          features: JSON.stringify(newProjectData.features),
          featured: 1,
        }]]); // SELECT by project_id

      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newProjectData);

      expect(res.status).toBe(201);
      expect(res.body.long_description).toBe(newProjectData.long_description);
      
      // Verify INSERT query includes long_description
      const insertCall = pool.query.mock.calls[0];
      expect(insertCall[0]).toContain('long_description');
      expect(insertCall[1]).toContain(newProjectData.long_description);
    });

    it('accepts null long_description', async () => {
      const newProjectData = {
        project_id: 'test-project-2',
        title: 'Test Project 2',
        tech: ['TypeScript'],
        description: 'Short description',
        long_description: null,
      };

      pool.query
        .mockResolvedValueOnce([{ insertId: 2 }])
        .mockResolvedValueOnce([[{
          id: 2,
          ...newProjectData,
          tech: JSON.stringify(newProjectData.tech),
          featured: 0,
          sort_order: 0,
        }]]);

      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newProjectData);

      expect(res.status).toBe(201);
      expect(res.body.long_description).toBeNull();
    });

    it('accepts omitted long_description (defaults to null)', async () => {
      const newProjectData = {
        project_id: 'test-project-3',
        title: 'Test Project 3',
        tech: ['Python'],
        description: 'Short description',
        // long_description intentionally omitted
      };

      pool.query
        .mockResolvedValueOnce([{ insertId: 3 }])
        .mockResolvedValueOnce([[{
          id: 3,
          ...newProjectData,
          long_description: null,
          tech: JSON.stringify(newProjectData.tech),
          featured: 0,
          sort_order: 0,
        }]]);

      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newProjectData);

      expect(res.status).toBe(201);
      expect(res.body.long_description).toBeNull();
    });
  });

  describe('PUT /api/projects/:id - update with long_description', () => {
    it('updates long_description field', async () => {
      const updateData = {
        long_description: 'Updated long-form content with new architecture details and implementation notes.',
      };

      // Mock sequence:
      // 1. UPDATE project
      // 2. SELECT updated project
      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }]) // UPDATE success
        .mockResolvedValueOnce([[{
          id: 1,
          project_id: 'existing-project',
          title: 'Existing Project',
          tech: JSON.stringify(['JavaScript']),
          description: 'Short description',
          long_description: updateData.long_description,
          featured: 0,
          sort_order: 0,
        }]]); // SELECT updated

      const res = await request(app)
        .put('/api/projects/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.long_description).toBe(updateData.long_description);
      
      // Verify UPDATE query includes long_description
      const updateCall = pool.query.mock.calls[0];
      expect(updateCall[0]).toContain('long_description');
      expect(updateCall[1]).toContain(updateData.long_description);
    });

    it('can clear long_description by setting to null', async () => {
      const updateData = {
        long_description: null,
      };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[{
          id: 1,
          project_id: 'existing-project',
          title: 'Existing Project',
          tech: JSON.stringify(['JavaScript']),
          description: 'Short description',
          long_description: null,
          featured: 0,
          sort_order: 0,
        }]]);

      const res = await request(app)
        .put('/api/projects/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.long_description).toBeNull();
    });
  });

  describe('GET /api/projects - list returns long_description', () => {
    it('includes long_description in response', async () => {
      const projectRows = [
        {
          id: 1,
          project_id: 'project-1',
          title: 'Project 1',
          tech: JSON.stringify(['JavaScript']),
          description: 'Short description 1',
          long_description: 'Detailed long-form content for project 1',
          featured: 1,
          sort_order: 1,
        },
        {
          id: 2,
          project_id: 'project-2',
          title: 'Project 2',
          tech: JSON.stringify(['TypeScript']),
          description: 'Short description 2',
          long_description: null,
          featured: 0,
          sort_order: 2,
        },
      ];

      pool.query.mockResolvedValueOnce([projectRows]);

      const res = await request(app).get('/api/projects');

      expect(res.status).toBe(200);
      expect(res.body[0].long_description).toBe('Detailed long-form content for project 1');
      expect(res.body[1].long_description).toBeNull();
    });
  });

  describe('GET /api/projects/:id - get by id returns long_description', () => {
    it('includes long_description in response', async () => {
      const projectRow = {
        id: 1,
        project_id: 'test-project',
        title: 'Test Project',
        tech: JSON.stringify(['JavaScript']),
        description: 'Short description',
        long_description: 'Comprehensive project writeup with architecture notes',
        featured: 0,
        sort_order: 0,
      };

      pool.query.mockResolvedValueOnce([[projectRow]]);

      const res = await request(app).get('/api/projects/test-project');

      expect(res.status).toBe(200);
      expect(res.body.long_description).toBe('Comprehensive project writeup with architecture notes');
    });
  });
});

// ─── Work Projects long_description tests ────────────────────────────────────

describe('Work Projects API - long_description field handling', () => {
  const validToken = makeToken();

  describe('POST /api/work-projects - create with long_description', () => {
    it('accepts and persists long_description field', async () => {
      const newWorkProjectData = {
        slug: 'test-work-project',
        title: 'Test Work Project',
        subheading: 'A test work project',
        description: 'Short description',
        long_description: 'This is a detailed case study with comprehensive implementation details, challenges faced, and solutions implemented.',
        contribution_type: 'Full Product',
        tech_stack: ['React', 'Node.js', 'PostgreSQL'],
        featured: true,
        sort_order: 1,
      };

      // Mock sequence:
      // 1. Check for duplicate slug (none)
      // 2. INSERT new work project
      // 3. SELECT the new work project by slug
      // 4. SELECT media for the new project (empty)
      pool.query
        .mockResolvedValueOnce([[]]) // No duplicate slug
        .mockResolvedValueOnce([{ insertId: 1 }]) // INSERT success
        .mockResolvedValueOnce([[{
          id: 1,
          ...newWorkProjectData,
          tech_stack: JSON.stringify(newWorkProjectData.tech_stack),
          featured: 1,
        }]]) // SELECT by slug
        .mockResolvedValueOnce([[]]); // No media

      const res = await request(app)
        .post('/api/work-projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newWorkProjectData);

      expect(res.status).toBe(201);
      expect(res.body.long_description).toBe(newWorkProjectData.long_description);
      
      // Verify INSERT query includes long_description
      const insertCall = pool.query.mock.calls[1]; // Second call is INSERT
      expect(insertCall[0]).toContain('long_description');
      expect(insertCall[1]).toContain(newWorkProjectData.long_description);
    });

    it('accepts null long_description', async () => {
      const newWorkProjectData = {
        slug: 'test-work-project-2',
        title: 'Test Work Project 2',
        description: 'Short description',
        long_description: null,
        contribution_type: 'Feature Contribution',
      };

      pool.query
        .mockResolvedValueOnce([[]]) // No duplicate
        .mockResolvedValueOnce([{ insertId: 2 }])
        .mockResolvedValueOnce([[{
          id: 2,
          ...newWorkProjectData,
          featured: 0,
          sort_order: 0,
        }]])
        .mockResolvedValueOnce([[]]);

      const res = await request(app)
        .post('/api/work-projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newWorkProjectData);

      expect(res.status).toBe(201);
      expect(res.body.long_description).toBeNull();
    });

    it('accepts omitted long_description (defaults to null)', async () => {
      const newWorkProjectData = {
        slug: 'test-work-project-3',
        title: 'Test Work Project 3',
        description: 'Short description',
        contribution_type: 'Worked On Module',
        // long_description intentionally omitted
      };

      pool.query
        .mockResolvedValueOnce([[]]) // No duplicate
        .mockResolvedValueOnce([{ insertId: 3 }])
        .mockResolvedValueOnce([[{
          id: 3,
          ...newWorkProjectData,
          long_description: null,
          featured: 0,
          sort_order: 0,
        }]])
        .mockResolvedValueOnce([[]]);

      const res = await request(app)
        .post('/api/work-projects')
        .set('Authorization', `Bearer ${validToken}`)
        .send(newWorkProjectData);

      expect(res.status).toBe(201);
      expect(res.body.long_description).toBeNull();
    });
  });

  describe('PUT /api/work-projects/:id - update with long_description', () => {
    it('updates long_description field', async () => {
      const updateData = {
        long_description: 'Updated case study content with new insights and detailed technical analysis.',
      };

      // Mock sequence:
      // 1. UPDATE work project
      // 2. SELECT updated work project
      // 3. SELECT media for the project
      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }]) // UPDATE success
        .mockResolvedValueOnce([[{
          id: 1,
          slug: 'existing-work-project',
          title: 'Existing Work Project',
          description: 'Short description',
          long_description: updateData.long_description,
          contribution_type: 'Full Product',
          featured: 0,
          sort_order: 0,
        }]]) // SELECT updated
        .mockResolvedValueOnce([[]]); // No media

      const res = await request(app)
        .put('/api/work-projects/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.long_description).toBe(updateData.long_description);
      
      // Verify UPDATE query includes long_description
      const updateCall = pool.query.mock.calls[0];
      expect(updateCall[0]).toContain('long_description');
      expect(updateCall[1]).toContain(updateData.long_description);
    });

    it('can clear long_description by setting to null', async () => {
      const updateData = {
        long_description: null,
      };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[{
          id: 1,
          slug: 'existing-work-project',
          title: 'Existing Work Project',
          description: 'Short description',
          long_description: null,
          contribution_type: 'Full Product',
          featured: 0,
          sort_order: 0,
        }]])
        .mockResolvedValueOnce([[]]);

      const res = await request(app)
        .put('/api/work-projects/1')
        .set('Authorization', `Bearer ${validToken}`)
        .send(updateData);

      expect(res.status).toBe(200);
      expect(res.body.long_description).toBeNull();
    });
  });

  describe('GET /api/work-projects - list returns long_description', () => {
    it('includes long_description in response', async () => {
      const workProjectRows = [
        {
          id: 1,
          slug: 'work-project-1',
          title: 'Work Project 1',
          description: 'Short description 1',
          long_description: 'Detailed case study content for work project 1',
          contribution_type: 'Full Product',
          tech_stack: JSON.stringify(['React']),
          featured: 1,
          sort_order: 1,
        },
        {
          id: 2,
          slug: 'work-project-2',
          title: 'Work Project 2',
          description: 'Short description 2',
          long_description: null,
          contribution_type: 'Feature Contribution',
          tech_stack: JSON.stringify(['Vue']),
          featured: 0,
          sort_order: 2,
        },
      ];

      pool.query
        .mockResolvedValueOnce([workProjectRows]) // Work projects
        .mockResolvedValueOnce([[]]); // Media

      const res = await request(app).get('/api/work-projects');

      expect(res.status).toBe(200);
      expect(res.body[0].long_description).toBe('Detailed case study content for work project 1');
      expect(res.body[1].long_description).toBeNull();
    });
  });

  describe('GET /api/work-projects/:slug - get by slug returns long_description', () => {
    it('includes long_description in response', async () => {
      const workProjectRow = {
        id: 1,
        slug: 'test-work-project',
        title: 'Test Work Project',
        description: 'Short description',
        long_description: 'Comprehensive case study with detailed technical analysis',
        contribution_type: 'Full Product',
        tech_stack: JSON.stringify(['React', 'Node.js']),
        featured: 0,
        sort_order: 0,
      };

      pool.query
        .mockResolvedValueOnce([[workProjectRow]]) // Work project
        .mockResolvedValueOnce([[]]); // Media

      const res = await request(app).get('/api/work-projects/test-work-project');

      expect(res.status).toBe(200);
      expect(res.body.long_description).toBe('Comprehensive case study with detailed technical analysis');
    });
  });
});
