# Yula Project Management Portal

A modern construction project-management workspace built around a React + TypeScript frontend, Node.js/Express API, Prisma ORM and PostgreSQL.

## Architecture

```text
React 19 + TypeScript + Vite
            │
            │ authenticated HTTP / cookies
            ▼
      Node.js + Express
            │
            ▼
        Prisma 7
            │
            ▼
        PostgreSQL
```

## What is included

- Modern responsive project workspace
- Light and dark themes with persisted preference
- Database-backed signup, login, logout and protected routes
- Project overview with live activity metrics
- Project and schedule discovery backed by PostgreSQL
- Scheduler/Gantt with hierarchy, search, expand/collapse and activity details
- Activity progress, dates, resources, comments, references and dependencies
- Project template creation and template activity management
- Loading, empty and error states
- Reduced-motion support
- `.env.example` and database migrations

## Requirements

- Node.js 20+
- npm 10+
- PostgreSQL 14+

## Setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to your PostgreSQL database.
3. Install dependencies:

```bash
npm run install:all
```

4. Generate Prisma Client:

```bash
npm run db:generate
```

5. Apply migrations:

```bash
npm run db:migrate
```

For a new database that needs the bundled construction schedule data:

```bash
npm run db:seed
```

Create the development login user:

```bash
npm run db:seed-users
```

The seed script prints the development credentials. Change the password after first login.

## Run locally

Terminal 1:

```bash
npm run dev:backend
```

Terminal 2:

```bash
npm run dev:frontend
```

Frontend: `http://localhost:5173`

Backend health check: `http://localhost:5000/health`

The Vite development server proxies `/api` to the Express backend. `VITE_API_URL` can stay empty for local development.

## Environment

```env
DATABASE_URL="postgresql://user:password@localhost:5432/forma_scheduler?schema=public"
PORT=5000
FRONTEND_ORIGIN="http://localhost:5173"
VITE_API_URL=""
```

Never put `DATABASE_URL` or other server secrets in the frontend.

## Production builds

```bash
npm run build:frontend
npm run build:backend
```

The frontend build is written to `frontend/dist`. The backend build is written to `backend/dist`.

## Main API routes

```text
POST /api/auth/signup
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me

GET  /api/projects
GET  /api/projects/:projectId
GET  /api/projects/:projectId/schedules
GET  /api/schedules/:scheduleId
GET  /api/schedules/:scheduleId/activities

GET  /api/templates
POST /api/templates
POST /api/template-activities
```

All application data routes are protected by the Express authentication middleware.

## Scheduler notes

The scheduler is intentionally desktop-oriented because construction Gantt views need horizontal space. The activity table and timeline share vertical scrolling, while the timeline keeps its own horizontal scroll surface. Sticky headers and activity columns are retained so large schedules remain navigable.

## Database notes

The bundled seed imports the supplied construction schedule and its hierarchy/dependencies into PostgreSQL. Do not run `npm run db:seed` against a database containing production data unless you intend to replace the scheduler dataset.

## Project structure

```text
frontend/
  App.tsx
  main.tsx
  src/
    components/layout/
    components/scheduler/
    lib/
    pages/
    types/

backend/
  src/
    lib/
    routes/
    generated/prisma/

prisma/
  schema.prisma
  migrations/
  seed.ts
  seed-users.ts

data/
  supplied construction schedule sources
```

## Quality checks

Before delivery, run:

```bash
npm run build:frontend
npm run build:backend
```

Then verify login, project navigation, scheduler loading, Gantt horizontal/vertical scrolling, activity details, template CRUD and light/dark theme switching against a PostgreSQL-backed environment.
