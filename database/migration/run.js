// database/migration/run.js
require('dotenv').config();
const fs   = require('fs');
const path = require('path');
const pool = require('../db');

async function runMigrations() {
  const sqlDir = path.join(__dirname, 'sql');
  const files  = fs.readdirSync(sqlDir)
    .filter(f => f.endsWith('.sql'))
    .sort();                          // ascending numeric order

  for (const file of files) {
    const sql = fs.readFileSync(path.join(sqlDir, file), 'utf8');
    try {
      // Split on semicolons to handle multi-statement files
      const statements = sql.split(';').map(s => s.trim()).filter(Boolean);
      for (const stmt of statements) {
        await pool.query(stmt);
      }
      console.log(`[migrate] ✓ ${file}`);
    } catch (err) {
      console.error(`[migrate] ✗ ${file}: ${err.message}`);
      process.exit(1);
    }
  }

  console.log('[migrate] All migrations complete');
  process.exit(0);
}

runMigrations();
