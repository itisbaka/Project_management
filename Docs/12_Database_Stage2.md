# Database Stage 2 — PostgreSQL + Prisma

Status: schema, migration, and seed against **local PostgreSQL**. The React app is still in-memory.

## Local database (not Docker, not AWS)

- PostgreSQL 18.6
- `localhost:5433`
- Database `project_management`
- User `postgres`
- Connection: `DATABASE_URL` in `.env` (see `.env.example`)

## Added / used

- `prisma/schema.prisma` — durable model matching `src/types/domain.ts`
- `prisma/migrations/0001_init/migration.sql` — tables, FKs (`RESTRICT`), indexes, partial unique invariants
- `prisma/seed.ts` — writes `createInitialState()` so demo IDs and membership meaning stay aligned
- `.env.example` — `DATABASE_URL` only

## Not changed

No API, no PlatformProvider replacement, no engine/permissions/UI/Gantt changes. AWS/CDK remains deferred.

## Next stage

Server-side repositories + API. Prisma stays server-only.
