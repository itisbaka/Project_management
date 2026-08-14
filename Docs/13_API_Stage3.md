# API Stage 3 — local PostgreSQL-backed server

The Vite UI no longer treats in-memory `PlatformState` as the system of record. Domain data is loaded from PostgreSQL through a local HTTP API. The existing `engine.ts` / `permissions.ts` / `scheduleSnapshot.ts` still own business rules.

AWS/CDK, document import, and production auth are **not** in this stage.

## Architecture

```
React (PlatformProvider cache)
  -> GET/POST /api/*  (Vite proxy in development)
      -> src/server (Node HTTP)
          -> membership check (Prisma)
          -> load project-scoped PlatformState
          -> engine operation
          -> persist result in one Prisma transaction
              -> PostgreSQL
```

The browser receives only:

- demo users (needed for the demo user switcher / add-member list)
- projects the current demo user is an **active** member of
- schedules, activities, versions, comments, plans, and members for those projects

S. Kumar never receives Tower or Riverside payloads.

## Demo user

Header: `X-Demo-User-Id: user_mehta | user_nair | user_kumar`

- missing/unknown user → **401**
- authenticated but not an active project member → **403** `"Access denied"` (no project name)
- engine permission failure → **403**
- missing resource → **404**
- validation / cycle / duplicate → **409** or **400**

The demo-user id is also stored in `localStorage` (`construction-pm-demo-user`) so reload keeps the same user. That is **not** production authentication.

RBAC is unchanged: membership first, then demo role. Site Engineer may still commit via `activity.update_progress`. Viewer cannot mutate.

## Persistence

`runEngine(userId, projectId, op)`:

1. `loadProjectState` (that project only, plus the three demo users)
2. existing engine function
3. if `ok: false`, no writes
4. if `ok: true`, upsert the resulting slice in one transaction (soft deletes stay rows)

Comments are stored on `activity_comments` and are **not** part of version pictures. Clean commit is a no-op (no new `ScheduleVersion`, no `schedule.committed` audit).

## Local commands

PostgreSQL 18 must already be running on `localhost:5433`. Docker is not required.

```bash
# .env must contain DATABASE_URL (gitignored)
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

`npm run dev` starts the API on port **8787** and Vite with `/api` proxied to it.

API only:

```bash
npm run server
```

Tests (existing 83 in-memory + API integration against local Postgres):

```bash
npm test
```

## Known limitations

- Demo header is not real login.
- `PlatformProvider` still caches a **user-scoped** `PlatformState` for the UI. It is not the whole database, but it is a cache; reload after another tab’s writes is not live-sync.
- `currentUserId` / recently opened projects are client-only.
- No AWS/CDK/RDS. Later deploys should keep `DATABASE_URL` and run this API behind a reverse proxy.
