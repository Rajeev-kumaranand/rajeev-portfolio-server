// database/seed/run.js
require('dotenv').config();
const fs     = require('fs');
const path   = require('path');
const bcrypt = require('bcrypt');
const pool   = require('../db');

async function runSeeds() {
  const sqlDir = path.join(__dirname, 'sql');
  const files  = fs.readdirSync(sqlDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    let sql = fs.readFileSync(path.join(sqlDir, file), 'utf8');

    // Replace bcrypt placeholder with a real hash
    if (sql.includes('PLACEHOLDER_REPLACE_WITH_REAL_BCRYPT_HASH_OF_admin123')) {
      const hash = await bcrypt.hash('admin123', 10);
      sql = sql.replace(
        /'\$2b\$10\$PLACEHOLDER_REPLACE_WITH_REAL_BCRYPT_HASH_OF_admin123'/,
        `'${hash}'`
      );
    }

    try {
      const statements = sql.split(';').map(s => s.trim()).filter(Boolean);
      for (const stmt of statements) {
        await pool.query(stmt);
      }
      console.log(`[seed] ✓ ${file}`);
    } catch (err) {
      console.error(`[seed] ✗ ${file}: ${err.message}`);
      process.exit(1);
    }
  }

  console.log('[seed] All seeds complete');
  process.exit(0);
}

runSeeds();
