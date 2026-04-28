// src/__tests__/profile.integration.test.js
// Integration tests for GET /api/profile and PUT /api/profile
// Uses supertest against the Express app; db pool is mocked — no real DB needed.
//
// Requirements: 2.1, 2.2, 2.3, 2.5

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

const JWT_SECRET = 'profile-test-secret';

// A representative singleton profile row as returned by MySQL.
// JSON fields (hero, skills, education) are already parsed objects because
// mysql2 auto-parses JSON columns; profileService.parseJsonFields handles
// the string-fallback case.
const PROFILE_ROW = {
  id:       1,
  name:     'Jane Dev',
  role:     'Full-Stack Engineer',
  location: 'London, UK',
  email:    'jane@example.com',
  phone:    '+44 7700 900000',
  github:   'https://github.com/janedev',
  bio:      'I build things for the web.',
  hero: {
    title:           'Hi, I\'m Jane',
    subtitle:        'Full-Stack Engineer',
    ctaText:         'View my work',
    backgroundImage: '/assets/images/hero.png',
    backgroundVideo: null,
  },
  skills: {
    frontend:         ['React', 'TypeScript'],
    backend:          ['Node.js', 'Express'],
    database:         ['MySQL', 'PostgreSQL'],
    tools:            ['Git', 'Docker'],
    principles:       ['Clean Code', 'TDD'],
    currentlyLearning:['Rust'],
  },
  education: [
    { degree: 'BSc Computer Science', institute: 'University of Example', duration: '2018-2021' },
  ],
  resume:     '/assets/resume/resume.pdf',
  created_at: '2024-01-01T00:00:00.000Z',
  updated_at: '2024-01-01T00:00:00.000Z',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a valid signed JWT for a test admin. */
function makeToken() {
  return jwt.sign({ id: 1, username: 'admin' }, JWT_SECRET, { expiresIn: '1h' });
}

/** Return a mock pool.query result for a profile SELECT. */
function mockProfileSelect(overrides = {}) {
  return [[{ ...PROFILE_ROW, ...overrides }]];
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET  = JWT_SECRET;
  process.env.CORS_ORIGIN = '*';
});

// ─── GET /api/profile ─────────────────────────────────────────────────────────

describe('GET /api/profile', () => {
  it('returns 200 with the singleton profile record', async () => {
    pool.query.mockResolvedValueOnce(mockProfileSelect());

    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id:   1,
      name: PROFILE_ROW.name,
      role: PROFILE_ROW.role,
    });
  });

  it('returns all required top-level fields', async () => {
    pool.query.mockResolvedValueOnce(mockProfileSelect());

    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);

    const requiredFields = [
      'id', 'name', 'role', 'location', 'email', 'phone',
      'github', 'bio', 'hero', 'skills', 'education', 'resume',
    ];
    for (const field of requiredFields) {
      expect(res.body).toHaveProperty(field);
    }
  });

  it('returns skills as a structured object with all required keys — Requirement 2.5', async () => {
    pool.query.mockResolvedValueOnce(mockProfileSelect());

    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);
    expect(res.body.skills).toMatchObject({
      frontend:          expect.any(Array),
      backend:           expect.any(Array),
      database:          expect.any(Array),
      tools:             expect.any(Array),
      principles:        expect.any(Array),
      currentlyLearning: expect.any(Array),
    });
  });

  it('returns hero as an object', async () => {
    pool.query.mockResolvedValueOnce(mockProfileSelect());

    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);
    expect(typeof res.body.hero).toBe('object');
    expect(res.body.hero).not.toBeNull();
  });

  it('returns education as an array', async () => {
    pool.query.mockResolvedValueOnce(mockProfileSelect());

    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.education)).toBe(true);
  });

  it('is a public route — no Authorization header required', async () => {
    pool.query.mockResolvedValueOnce(mockProfileSelect());

    // Deliberately no .set('Authorization', ...) call
    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);
  });

  it('parses JSON fields stored as strings (mysql2 string fallback)', async () => {
    // Simulate mysql2 returning JSON columns as raw strings
    pool.query.mockResolvedValueOnce([[{
      ...PROFILE_ROW,
      skills:    JSON.stringify(PROFILE_ROW.skills),
      hero:      JSON.stringify(PROFILE_ROW.hero),
      education: JSON.stringify(PROFILE_ROW.education),
    }]]);

    const res = await request(app).get('/api/profile');

    expect(res.status).toBe(200);
    expect(typeof res.body.skills).toBe('object');
    expect(typeof res.body.hero).toBe('object');
    expect(Array.isArray(res.body.education)).toBe(true);
  });
});

// ─── PUT /api/profile ─────────────────────────────────────────────────────────

describe('PUT /api/profile', () => {
  describe('successful partial updates — Requirement 2.2', () => {
    it('returns 200 with the updated profile when a single field is supplied', async () => {
      const updatedRow = { ...PROFILE_ROW, name: 'Updated Name' };

      // profileService.updateProfile calls pool.query twice:
      // 1. UPDATE profile SET ...
      // 2. SELECT * FROM profile WHERE id = 1  (getProfile)
      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])   // UPDATE
        .mockResolvedValueOnce([[updatedRow]]);           // SELECT

      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Updated Name' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Updated Name');
    });

    it('returns 200 when multiple fields are supplied', async () => {
      const updatedRow = { ...PROFILE_ROW, name: 'New Name', role: 'New Role' };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[updatedRow]]);

      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'New Name', role: 'New Role' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('New Name');
      expect(res.body.role).toBe('New Role');
    });

    it('preserves untouched fields in the returned profile', async () => {
      // Only updating `bio`; all other fields should remain as in PROFILE_ROW
      const updatedRow = { ...PROFILE_ROW, bio: 'New bio text.' };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[updatedRow]]);

      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ bio: 'New bio text.' });

      expect(res.status).toBe(200);
      // Untouched fields are still present
      expect(res.body.name).toBe(PROFILE_ROW.name);
      expect(res.body.role).toBe(PROFILE_ROW.role);
      expect(res.body.email).toBe(PROFILE_ROW.email);
    });

    it('accepts a JSON field update (skills)', async () => {
      const newSkills = { ...PROFILE_ROW.skills, frontend: ['React', 'Vue'] };
      const updatedRow = { ...PROFILE_ROW, skills: newSkills };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[updatedRow]]);

      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ skills: newSkills });

      expect(res.status).toBe(200);
      expect(res.body.skills.frontend).toEqual(['React', 'Vue']);
    });

    it('accepts a JSON field update (hero)', async () => {
      const newHero = { ...PROFILE_ROW.hero, title: 'Hello World' };
      const updatedRow = { ...PROFILE_ROW, hero: newHero };

      pool.query
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([[updatedRow]]);

      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ hero: newHero });

      expect(res.status).toBe(200);
      expect(res.body.hero.title).toBe('Hello World');
    });
  });

  describe('validation — Requirement 2.3', () => {
    it('returns 400 when the request body contains no recognised fields', async () => {
      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ unknownField: 'value', anotherBadKey: 123 });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when the request body is empty', async () => {
      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('error response body has the shape { error: string }', async () => {
      const token = makeToken();

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ notAField: true });

      expect(res.status).toBe(400);
      expect(Object.keys(res.body)).toEqual(['error']);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
    });
  });

  describe('authentication — Requirement 1.4', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      const res = await request(app)
        .put('/api/profile')
        .send({ name: 'Hacker' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when an invalid token is provided', async () => {
      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', 'Bearer invalid.token.here')
        .send({ name: 'Hacker' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is signed with the wrong secret', async () => {
      const badToken = jwt.sign({ id: 1, username: 'admin' }, 'wrong-secret', { expiresIn: '1h' });

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${badToken}`)
        .send({ name: 'Hacker' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 401 when token is expired', async () => {
      const expiredToken = jwt.sign(
        { id: 1, username: 'admin' },
        JWT_SECRET,
        { expiresIn: -1 }
      );

      const res = await request(app)
        .put('/api/profile')
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({ name: 'Hacker' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });
  });
});
