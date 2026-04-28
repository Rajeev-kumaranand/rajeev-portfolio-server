// database/migration/backfill-media-urls.js
// One-time idempotent migration to convert relative media URL paths stored in the
// database to absolute URLs by prepending BASE_URL.
//
// Safe to run multiple times — normalizeMediaUrl is a no-op on already-absolute URLs.
//
// Usage:
//   node server/database/migration/backfill-media-urls.js
//
// Requirements: 2.1, 2.2

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const pool = require('../db');
const { normalizeMediaUrl } = require('../../src/utils/normalizeMediaUrl');

/**
 * Backfill a single-column URL field in a table.
 * Fetches all rows, applies normalizeMediaUrl, and updates only rows where the
 * value changed (i.e., was a relative path).
 *
 * @param {object} conn   - mysql2 connection
 * @param {string} table  - Table name
 * @param {string} column - Column name containing the URL
 * @param {string} idCol  - Primary key column name (default: 'id')
 */
async function backfillColumn(conn, table, column, idCol = 'id') {
  const [rows] = await conn.query(`SELECT ${idCol}, \`${column}\` FROM \`${table}\``);

  let updated = 0;
  for (const row of rows) {
    const original = row[column];
    if (original == null) continue;

    const normalized = normalizeMediaUrl(original);
    if (normalized !== original) {
      await conn.query(
        `UPDATE \`${table}\` SET \`${column}\` = ? WHERE \`${idCol}\` = ?`,
        [normalized, row[idCol]]
      );
      updated++;
    }
  }

  console.log(`[backfill] ${table}.${column}: ${rows.length} rows checked, ${updated} updated`);
}

/**
 * Backfill the footer_content JSON blob.
 * Parses the JSON, normalizes resume_url inside it, and writes back only if changed.
 */
async function backfillFooterContent(conn) {
  const [rows] = await conn.query('SELECT id, content FROM footer_content');

  let updated = 0;
  for (const row of rows) {
    let content = row.content;
    if (typeof content === 'string') {
      try { content = JSON.parse(content); } catch { continue; }
    }
    if (!content || typeof content !== 'object') continue;

    let changed = false;

    if (content.resume_url != null) {
      const normalized = normalizeMediaUrl(content.resume_url);
      if (normalized !== content.resume_url) {
        content.resume_url = normalized;
        changed = true;
      }
    }

    if (changed) {
      await conn.query(
        'UPDATE footer_content SET content = ? WHERE id = ?',
        [JSON.stringify(content), row.id]
      );
      updated++;
    }
  }

  console.log(`[backfill] footer_content.resume_url: ${rows.length} rows checked, ${updated} updated`);
}

async function run() {
  const conn = await pool.getConnection();

  try {
    console.log('[backfill] Starting media URL backfill migration...');

    await backfillColumn(conn, 'gallery',         'src');
    await backfillColumn(conn, 'profile',         'resume');
    await backfillColumn(conn, 'projects',        'image');
    await backfillColumn(conn, 'projects',        'video');
    await backfillColumn(conn, 'projects_media',  'src');
    await backfillColumn(conn, 'project_media',   'src');
    await backfillColumn(conn, 'work_projects',   'thumbnail');
    await backfillFooterContent(conn);

    console.log('[backfill] Migration complete.');
  } catch (err) {
    console.error('[backfill] Migration failed:', err.message);
    process.exit(1);
  } finally {
    conn.release();
    process.exit(0);
  }
}

run();
