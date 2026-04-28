// src/services/__tests__/authService.test.js
// Unit tests for authService — db pool is fully mocked, no real DB needed.

'use strict';

const bcrypt = require('bcrypt');
const jwt    = require('jsonwebtoken');

// ─── Mock the db pool before requiring authService ───────────────────────────
jest.mock('../../../database/db', () => ({
  query: jest.fn(),
}));

const pool        = require('../../../database/db');
const authService = require('../authService');

// ─── Helpers ─────────────────────────────────────────────────────────────────

const VALID_USERNAME = 'admin';
const VALID_PASSWORD = 'admin123';
const ADMIN_ID       = 1;

async function makeHash(password) {
  return bcrypt.hash(password, 10);
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET     = 'test-secret-key';
  process.env.JWT_EXPIRES_IN = '1h';
});

// ─── login() ─────────────────────────────────────────────────────────────────

describe('authService.login', () => {
  describe('valid credentials', () => {
    it('returns a JWT token and admin object on success', async () => {
      const hash = await makeHash(VALID_PASSWORD);

      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: VALID_USERNAME, password_hash: hash }],
      ]);

      const result = await authService.login(VALID_USERNAME, VALID_PASSWORD);

      expect(result).toHaveProperty('token');
      expect(result).toHaveProperty('admin');
      expect(result.admin).toEqual({ id: ADMIN_ID, username: VALID_USERNAME });
    });

    it('returns a token that decodes to the correct payload', async () => {
      const hash = await makeHash(VALID_PASSWORD);

      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: VALID_USERNAME, password_hash: hash }],
      ]);

      const { token } = await authService.login(VALID_USERNAME, VALID_PASSWORD);
      const decoded   = jwt.verify(token, process.env.JWT_SECRET);

      expect(decoded.id).toBe(ADMIN_ID);
      expect(decoded.username).toBe(VALID_USERNAME);
    });

    it('uses JWT_EXPIRES_IN env var for token expiry', async () => {
      process.env.JWT_EXPIRES_IN = '2h';
      const hash = await makeHash(VALID_PASSWORD);

      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: VALID_USERNAME, password_hash: hash }],
      ]);

      const { token } = await authService.login(VALID_USERNAME, VALID_PASSWORD);
      const decoded   = jwt.verify(token, process.env.JWT_SECRET);

      // exp - iat should be ~7200 seconds (2 hours)
      expect(decoded.exp - decoded.iat).toBeCloseTo(7200, -2);
    });

    it('falls back to 7d expiry when JWT_EXPIRES_IN is not set', async () => {
      delete process.env.JWT_EXPIRES_IN;
      const hash = await makeHash(VALID_PASSWORD);

      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: VALID_USERNAME, password_hash: hash }],
      ]);

      const { token } = await authService.login(VALID_USERNAME, VALID_PASSWORD);
      const decoded   = jwt.verify(token, process.env.JWT_SECRET);

      // 7 days = 604800 seconds
      expect(decoded.exp - decoded.iat).toBeCloseTo(604800, -2);
    });

    it('queries the admins table with the supplied username', async () => {
      const hash = await makeHash(VALID_PASSWORD);

      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: VALID_USERNAME, password_hash: hash }],
      ]);

      await authService.login(VALID_USERNAME, VALID_PASSWORD);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        [VALID_USERNAME]
      );
    });
  });

  describe('wrong password', () => {
    it('throws "Invalid credentials" when password does not match', async () => {
      const hash = await makeHash(VALID_PASSWORD);

      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: VALID_USERNAME, password_hash: hash }],
      ]);

      await expect(
        authService.login(VALID_USERNAME, 'wrong-password')
      ).rejects.toThrow('Invalid credentials');
    });

    it('does not return a token on wrong password', async () => {
      const hash = await makeHash(VALID_PASSWORD);

      pool.query.mockResolvedValueOnce([
        [{ id: ADMIN_ID, username: VALID_USERNAME, password_hash: hash }],
      ]);

      const result = authService.login(VALID_USERNAME, 'bad-pass');
      await expect(result).rejects.toThrow();
    });
  });

  describe('unknown username', () => {
    it('throws "Invalid credentials" when username is not found', async () => {
      pool.query.mockResolvedValueOnce([[]]); // empty result set

      await expect(
        authService.login('nonexistent', VALID_PASSWORD)
      ).rejects.toThrow('Invalid credentials');
    });

    it('does not call bcrypt.compare when username is not found', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const compareSpy = jest.spyOn(bcrypt, 'compare');

      await authService.login('ghost', VALID_PASSWORD).catch(() => {});

      expect(compareSpy).not.toHaveBeenCalled();
      compareSpy.mockRestore();
    });
  });

  describe('db error propagation', () => {
    it('propagates a db error thrown by pool.query', async () => {
      pool.query.mockRejectedValueOnce(new Error('DB connection lost'));

      await expect(
        authService.login(VALID_USERNAME, VALID_PASSWORD)
      ).rejects.toThrow('DB connection lost');
    });
  });
});

// ─── getMe() ─────────────────────────────────────────────────────────────────

describe('authService.getMe', () => {
  it('returns { id, username } for an existing admin', async () => {
    pool.query.mockResolvedValueOnce([
      [{ id: ADMIN_ID, username: VALID_USERNAME }],
    ]);

    const result = await authService.getMe(ADMIN_ID);

    expect(result).toEqual({ id: ADMIN_ID, username: VALID_USERNAME });
  });

  it('queries the admins table with the supplied id', async () => {
    pool.query.mockResolvedValueOnce([
      [{ id: ADMIN_ID, username: VALID_USERNAME }],
    ]);

    await authService.getMe(ADMIN_ID);

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('SELECT'),
      [ADMIN_ID]
    );
  });

  it('throws a 404 error when admin id is not found', async () => {
    pool.query.mockResolvedValueOnce([[]]); // empty result set

    await expect(authService.getMe(9999)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('throws an error with message "Admin not found" when id is missing', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    await expect(authService.getMe(9999)).rejects.toThrow('Admin not found');
  });

  it('propagates a db error thrown by pool.query', async () => {
    pool.query.mockRejectedValueOnce(new Error('Timeout'));

    await expect(authService.getMe(ADMIN_ID)).rejects.toThrow('Timeout');
  });
});
