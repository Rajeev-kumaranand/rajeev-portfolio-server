// database/reset.js
require('dotenv').config();
const path = require('path');
const pool = require('./db');
const { execSync } = require('child_process');

// Drop order respects FK dependencies
const DROP_ORDER = [
  'contact_messages',
  'project_media',
  'work_projects',
  'tech_stack_items',
  'tech_stack_groups',
  'gallery',
  'experience',
  'projects',
  'profile',
  'admins',
];

async function reset() {
  console.log('[reset] Dropping all tables...');
  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const table of DROP_ORDER) {
    await pool.query(`DROP TABLE IF EXISTS \`${table}\``);
    console.log(`[reset] Dropped table: ${table}`);
  }
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');
  console.log('[reset] All tables dropped. Re-enabling FK checks.');

  console.log('[reset] Running migrations...');
  execSync('node database/migration/run.js', { stdio: 'inherit', cwd: path.join(__dirname, '..') });

  console.log('[reset] Running seeds...');
  execSync('node database/seed/run.js', { stdio: 'inherit', cwd: path.join(__dirname, '..') });

  console.log('[reset] Reset complete.');
  process.exit(0);
}

reset().catch(err => {
  console.error('[reset] Error:', err.message);
  process.exit(1);
});
