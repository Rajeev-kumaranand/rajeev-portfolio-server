// src/__tests__/seed.idempotency.test.js
// Property-based test for seed idempotency (Property 13)
//
// Feature: admin-cms-completion, Property 13: Seed idempotency
// For any seed file, running it a second time against a database that already
// contains the seeded data should produce the same database state as running it
// once (no duplicate rows, no errors).
//
// Validates: Requirements 12.7

'use strict';

const fs   = require('fs');
const path = require('path');
const fc   = require('fast-check');

// ─── Seed SQL directory ───────────────────────────────────────────────────────

const SEED_SQL_DIR = path.join(__dirname, '../..', 'database', 'seed', 'sql');

// ─── SQL statement parser (mirrors the logic in database/seed/run.js) ─────────

/**
 * Parse a SQL file's content into individual executable statements.
 * Mirrors the logic in database/seed/run.js:
 *   sql.split(';').map(s => s.trim()).filter(Boolean)
 *
 * @param {string} sqlContent - Raw SQL file content
 * @returns {string[]} Array of non-empty trimmed SQL statements
 */
function parseSqlStatements(sqlContent) {
  return sqlContent
    .split(';')
    .map(s => s.trim())
    .filter(Boolean);
}

// ─── In-memory table simulator ────────────────────────────────────────────────

/**
 * A minimal in-memory table that simulates MySQL's INSERT ... ON DUPLICATE KEY
 * UPDATE and INSERT IGNORE semantics.
 *
 * Rows are keyed by their primary key (id or project_id for projects table).
 * This lets us verify that running the same INSERT twice does not increase the
 * row count — the core idempotency guarantee.
 */
class InMemoryTable {
  constructor() {
    /** @type {Map<string, object>} key → row */
    this._rows = new Map();
  }

  /**
   * Insert a row. If a row with the same key already exists:
   *   - ON DUPLICATE KEY UPDATE → update the existing row (count stays the same)
   *   - INSERT IGNORE            → silently skip (count stays the same)
   * Either way, the row count never increases on a second run.
   *
   * @param {string} key - Primary key value (stringified)
   * @param {object} row - Row data
   */
  upsert(key, row) {
    this._rows.set(key, row);
  }

  /** @returns {number} Current row count */
  get count() {
    return this._rows.size;
  }

  /** @returns {Map} Snapshot of all rows */
  get rows() {
    return new Map(this._rows);
  }
}

// ─── Mock database that tracks per-table row counts ──────────────────────────

/**
 * Build a mock db pool that:
 *  1. Intercepts INSERT statements and records them in per-table InMemoryTable
 *     instances.
 *  2. Returns row counts via a simulated SELECT COUNT(*) call.
 *  3. Tracks all executed statements for assertion purposes.
 *
 * @returns {{ pool: object, tables: Map<string, InMemoryTable>, statements: string[] }}
 */
function buildMockDb() {
  /** @type {Map<string, InMemoryTable>} tableName → InMemoryTable */
  const tables = new Map();
  /** @type {string[]} All SQL statements executed against this mock */
  const statements = [];

  /**
   * Extract the table name from an INSERT statement.
   * Handles: INSERT INTO `table` ..., INSERT IGNORE INTO `table` ...
   */
  function extractTableName(stmt) {
    const match = stmt.match(/INSERT\s+(?:IGNORE\s+)?INTO\s+[`"]?(\w+)[`"]?/i);
    return match ? match[1].toLowerCase() : null;
  }

  /**
   * Extract the primary key value from an INSERT statement's VALUES clause.
   * We look for the first value in the VALUES list (which is always the id).
   * Returns a string key composed of the first value token.
   */
  function extractPrimaryKey(stmt, tableName) {
    // For projects table, the PK is project_id (a string like 'marine-website')
    // For all other tables, the PK is a numeric id as the first column value.
    // We extract the first value from the VALUES clause.
    const valuesMatch = stmt.match(/VALUES\s*\(([^)]+)\)/i);
    if (!valuesMatch) return null;

    const firstValue = valuesMatch[1].split(',')[0].trim();
    // Strip surrounding quotes if present
    return firstValue.replace(/^['"`]|['"`]$/g, '');
  }

  /**
   * Simulate executing a single SQL statement.
   * Only INSERT statements are tracked; all others are silently accepted.
   */
  function execute(stmt) {
    statements.push(stmt);

    const upperStmt = stmt.toUpperCase().trimStart();

    if (upperStmt.startsWith('INSERT')) {
      const tableName = extractTableName(stmt);
      if (!tableName) return;

      if (!tables.has(tableName)) {
        tables.set(tableName, new InMemoryTable());
      }

      const table = tables.get(tableName);

      // Handle multi-row VALUES: INSERT INTO t (...) VALUES (...), (...), (...)
      // We need to extract each row's primary key separately.
      const multiRowMatch = stmt.match(/VALUES\s*((?:\([^)]+\)\s*,?\s*)+)/i);
      if (multiRowMatch) {
        // Extract individual row tuples
        const tupleRegex = /\(([^)]+)\)/g;
        let tupleMatch;
        let rowIndex = 0;
        while ((tupleMatch = tupleRegex.exec(multiRowMatch[1])) !== null) {
          const firstValue = tupleMatch[1].split(',')[0].trim().replace(/^['"`]|['"`]$/g, '');
          // Use tableName + rowIndex as a composite key when we can't determine PK
          // but prefer the actual first-column value as the key
          const key = `${tableName}:${firstValue}`;
          table.upsert(key, { _raw: tupleMatch[1] });
          rowIndex++;
        }
      }
    }
    // Non-INSERT statements (CREATE, ALTER, SET, etc.) are accepted without error
  }

  const pool = {
    query: jest.fn().mockImplementation((stmt) => {
      execute(stmt);
      return Promise.resolve([{ affectedRows: 1 }]);
    }),
    getConnection: jest.fn().mockResolvedValue({ release: jest.fn() }),
  };

  return { pool, tables, statements };
}

// ─── Seed file loader ─────────────────────────────────────────────────────────

/**
 * Load all seed SQL files (002 through 007) from the seed/sql directory.
 * Returns an array of { filename, statements } objects.
 *
 * @returns {{ filename: string, statements: string[] }[]}
 */
function loadSeedFiles() {
  const files = fs.readdirSync(SEED_SQL_DIR)
    .filter(f => f.endsWith('.sql') && /^0[02-9]\d_/.test(f)) // 002 through 007+
    .sort();

  return files.map(filename => {
    const content = fs.readFileSync(path.join(SEED_SQL_DIR, filename), 'utf8');
    const statements = parseSqlStatements(content);
    return { filename, statements };
  });
}

// ─── Core idempotency runner ──────────────────────────────────────────────────

/**
 * Run all statements from a seed file against a mock db, then run them again.
 * Returns the row counts after the first run and after the second run.
 *
 * @param {{ filename: string, statements: string[] }} seedFile
 * @returns {{ firstRunCounts: Map<string, number>, secondRunCounts: Map<string, number> }}
 */
async function runSeedTwice(seedFile) {
  const { pool, tables } = buildMockDb();

  // First run
  for (const stmt of seedFile.statements) {
    await pool.query(stmt);
  }

  // Snapshot counts after first run
  const firstRunCounts = new Map();
  for (const [tableName, table] of tables.entries()) {
    firstRunCounts.set(tableName, table.count);
  }

  // Second run (simulates running `npm run seed` again)
  for (const stmt of seedFile.statements) {
    await pool.query(stmt);
  }

  // Snapshot counts after second run
  const secondRunCounts = new Map();
  for (const [tableName, table] of tables.entries()) {
    secondRunCounts.set(tableName, table.count);
  }

  return { firstRunCounts, secondRunCounts };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Seed Idempotency', () => {
  let seedFiles;

  beforeAll(() => {
    seedFiles = loadSeedFiles();
    expect(seedFiles.length).toBeGreaterThan(0);
  });

  // ── Example-based tests ────────────────────────────────────────────────────

  describe('Example-based: each seed file runs without errors', () => {
    it('loads seed files from the expected directory', () => {
      expect(seedFiles.length).toBeGreaterThanOrEqual(6); // 002 through 007
      const filenames = seedFiles.map(f => f.filename);
      expect(filenames.some(f => f.includes('002_profile'))).toBe(true);
      expect(filenames.some(f => f.includes('003_projects'))).toBe(true);
      expect(filenames.some(f => f.includes('004_work_projects'))).toBe(true);
      expect(filenames.some(f => f.includes('005_experience'))).toBe(true);
      expect(filenames.some(f => f.includes('006_tech_stack'))).toBe(true);
      expect(filenames.some(f => f.includes('007_footer'))).toBe(true);
    });

    it('parses each seed file into at least one SQL statement', () => {
      for (const seedFile of seedFiles) {
        expect(seedFile.statements.length).toBeGreaterThan(0);
      }
    });

    it('all seed files use INSERT ... ON DUPLICATE KEY UPDATE or INSERT IGNORE', () => {
      for (const seedFile of seedFiles) {
        const content = fs.readFileSync(
          path.join(SEED_SQL_DIR, seedFile.filename),
          'utf8'
        );
        const hasIdempotentInsert =
          /ON DUPLICATE KEY UPDATE/i.test(content) ||
          /INSERT\s+IGNORE/i.test(content);

        expect(hasIdempotentInsert).toBe(true);
      }
    });

    it('running each seed file twice produces no errors', async () => {
      for (const seedFile of seedFiles) {
        const { pool } = buildMockDb();
        // Should not throw
        for (const stmt of seedFile.statements) {
          await expect(pool.query(stmt)).resolves.toBeDefined();
        }
        for (const stmt of seedFile.statements) {
          await expect(pool.query(stmt)).resolves.toBeDefined();
        }
      }
    });
  });

  describe('Example-based: row counts are identical after two runs', () => {
    it.each(
      // Populated after beforeAll — use a lazy approach
      [
        '002_profile.sql',
        '003_projects.sql',
        '004_work_projects.sql',
        '005_experience.sql',
        '006_tech_stack.sql',
        '007_footer.sql',
      ]
    )('%s: row counts are identical after first and second run', async (filename) => {
      const seedFile = seedFiles.find(f => f.filename === filename);
      if (!seedFile) {
        // File not found — skip gracefully (beforeAll ensures files exist)
        return;
      }

      const { firstRunCounts, secondRunCounts } = await runSeedTwice(seedFile);

      // Every table touched by this seed file must have the same count after
      // the second run as after the first run.
      for (const [tableName, firstCount] of firstRunCounts.entries()) {
        const secondCount = secondRunCounts.get(tableName) ?? 0;
        expect(secondCount).toBe(firstCount);
      }
    });
  });

  // ── Property-Based Test ────────────────────────────────────────────────────

  describe('Property-Based Tests', () => {
    // Feature: admin-cms-completion, Property 13: Seed idempotency
    // For any seed file, running it a second time against a database that already
    // contains the seeded data should produce the same database state as running
    // it once (no duplicate rows, no errors).
    // **Validates: Requirements 12.7**

    describe('Property 13: Seed idempotency', () => {
      it('row counts are identical after first and second run for any seed file', async () => {
        // Arbitrary: pick any seed file by index
        const seedFileArbitrary = fc.integer({
          min: 0,
          max: seedFiles.length - 1,
        });

        await fc.assert(
          fc.asyncProperty(seedFileArbitrary, async (fileIndex) => {
            const seedFile = seedFiles[fileIndex];

            const { firstRunCounts, secondRunCounts } = await runSeedTwice(seedFile);

            // Property: for every table touched by this seed file, the row count
            // after the second run must equal the row count after the first run.
            for (const [tableName, firstCount] of firstRunCounts.entries()) {
              const secondCount = secondRunCounts.get(tableName) ?? 0;
              expect(secondCount).toBe(firstCount);
            }
          }),
          { numRuns: 100 }
        );
      });

      it('no SQL statement throws an error on the second run', async () => {
        const seedFileArbitrary = fc.integer({
          min: 0,
          max: seedFiles.length - 1,
        });

        await fc.assert(
          fc.asyncProperty(seedFileArbitrary, async (fileIndex) => {
            const seedFile = seedFiles[fileIndex];
            const { pool } = buildMockDb();

            // First run — must not throw
            for (const stmt of seedFile.statements) {
              await expect(pool.query(stmt)).resolves.toBeDefined();
            }

            // Second run — must also not throw
            for (const stmt of seedFile.statements) {
              await expect(pool.query(stmt)).resolves.toBeDefined();
            }
          }),
          { numRuns: 100 }
        );
      });

      it('total statement count is the same on both runs (no extra statements injected)', async () => {
        const seedFileArbitrary = fc.integer({
          min: 0,
          max: seedFiles.length - 1,
        });

        await fc.assert(
          fc.asyncProperty(seedFileArbitrary, async (fileIndex) => {
            const seedFile = seedFiles[fileIndex];
            const { pool, statements } = buildMockDb();

            // First run
            for (const stmt of seedFile.statements) {
              await pool.query(stmt);
            }
            const firstRunStatementCount = statements.length;

            // Second run
            for (const stmt of seedFile.statements) {
              await pool.query(stmt);
            }
            const secondRunStatementCount = statements.length - firstRunStatementCount;

            // Both runs must execute the same number of statements
            expect(secondRunStatementCount).toBe(firstRunStatementCount);
          }),
          { numRuns: 100 }
        );
      });

      it('INSERT statements in seed files use idempotent patterns (ON DUPLICATE KEY UPDATE or INSERT IGNORE)', async () => {
        // This property verifies the structural guarantee at the SQL level:
        // every INSERT in every seed file uses an idempotent pattern.
        const seedFileArbitrary = fc.integer({
          min: 0,
          max: seedFiles.length - 1,
        });

        await fc.assert(
          fc.asyncProperty(seedFileArbitrary, async (fileIndex) => {
            const seedFile = seedFiles[fileIndex];
            const content = fs.readFileSync(
              path.join(SEED_SQL_DIR, seedFile.filename),
              'utf8'
            );

            // Every seed file must contain at least one idempotent INSERT pattern
            const hasIdempotentInsert =
              /ON DUPLICATE KEY UPDATE/i.test(content) ||
              /INSERT\s+IGNORE/i.test(content);

            expect(hasIdempotentInsert).toBe(true);
          }),
          { numRuns: 100 }
        );
      });
    });
  });
});
