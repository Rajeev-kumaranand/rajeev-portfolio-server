# Portfolio Backend CMS

A Node.js/Express.js REST API that serves as the single source of truth for all portfolio content. It replaces the static JSON/JS data files in the React frontend with a MySQL-backed, admin-authenticated content management system.

## Tech Stack

- **Runtime:** Node.js (CommonJS)
- **Framework:** Express.js 4.x
- **Database:** MySQL via mysql2/promise (raw SQL, no ORM)
- **Auth:** JWT (jsonwebtoken) + bcrypt password hashing
- **Testing:** Jest + Supertest + fast-check (property-based tests)

## Setup

### 1. Install dependencies

```bash
cd server
npm install
```

### 2. Configure environment variables

Copy the `.env` template and fill in your values:

```bash
cp .env .env.local
```

Edit `.env` and set:

| Variable      | Description                              | Example                    |
|---------------|------------------------------------------|----------------------------|
| `PORT`        | Port the server listens on               | `3001`                     |
| `DB_HOST`     | MySQL host                               | `localhost`                |
| `DB_USER`     | MySQL username                           | `root`                     |
| `DB_PASSWORD` | MySQL password                           | `your_password_here`       |
| `DB_NAME`     | MySQL database name                      | `portfolio_cms`            |
| `JWT_SECRET`  | Secret key for signing JWTs              | `your_jwt_secret_here`     |
| `CORS_ORIGIN` | Allowed CORS origin (use `*` for all)    | `http://localhost:5173`    |
| `BASE_URL`    | Public base URL of this server           | `http://localhost:3001`    |

### 3. Run database migrations

Creates all required tables in the configured MySQL database:

```bash
npm run migrate
```

### 4. Seed the database

Inserts the default admin record (username: `admin`, password: `admin123`):

```bash
npm run seed
```

> **Important:** Change the admin password after first login.

### 5. Start the server

Development mode (auto-restarts on file changes):

```bash
npm run dev
```

Production mode:

```bash
npm start
```

The API will be available at `http://localhost:3001` (or the configured `PORT`).

## Available Scripts

| Script          | Description                                      |
|-----------------|--------------------------------------------------|
| `npm start`     | Start the server with Node.js                    |
| `npm run dev`   | Start with nodemon (auto-restart on changes)     |
| `npm run migrate` | Run all pending SQL migrations                 |
| `npm run seed`  | Seed the database with initial data              |
| `npm run reset-db` | Drop all tables, re-migrate, and re-seed      |
| `npm test`      | Run all tests (unit, integration, property-based)|

## API Overview

All endpoints are prefixed with `/api`.

| Endpoint              | Public | Description                  |
|-----------------------|--------|------------------------------|
| `GET /api/health`     | ✓      | Health check                 |
| `POST /api/auth/login`| ✓      | Admin login, returns JWT     |
| `GET /api/auth/me`    |        | Get authenticated admin info |
| `GET /api/profile`    | ✓      | Get portfolio profile        |
| `PUT /api/profile`    |        | Update profile               |
| `GET /api/projects`   | ✓      | List personal projects       |
| `GET /api/work-projects` | ✓   | List work/client projects    |
| `GET /api/experience` | ✓      | List experience records      |
| `GET /api/tech-stack` | ✓      | List tech stack groups/items |
| `GET /api/gallery`    | ✓      | List gallery items           |
| `POST /api/contact`   | ✓      | Submit a contact message     |

Static assets are served from `/assets/` (images, videos, resume PDF).
