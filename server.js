// server/server.js
require('dotenv').config();

// Validate all required environment variables before starting
const REQUIRED_ENV_VARS = [
  'PORT',
  'DB_HOST',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME',
  'JWT_SECRET',
  'CORS_ORIGIN',
  'BASE_URL',
];

for (const varName of REQUIRED_ENV_VARS) {
  if (!process.env[varName]) {
    console.error(`[server] Missing required environment variable: ${varName}`);
    process.exit(1);
  }
}

const app  = require('./src/app');
const PORT = process.env.PORT;

app.listen(PORT, () => {
  console.log(`[server] Running on port ${PORT}`);
});
