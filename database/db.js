// database/db.js
require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host:     process.env.DB_HOST,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
});

// Test connection on module load
pool.getConnection()
  .then(conn => {
    console.log('[db] MySQL connection pool established');
    conn.release();
  })
  .catch(err => {
    console.error('[db] Failed to connect to MySQL:', err.message);
    process.exit(1);
  });

module.exports = pool;
