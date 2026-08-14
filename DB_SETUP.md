# Database setup — Stage 2

This stage adds PostgreSQL + Prisma persistence **without changing the React app or domain engine**.

AWS/CDK, RDS, and Docker are **not** required for this stage. The app still runs in memory until the API stage.

## Local PostgreSQL (this environment)

- PostgreSQL 18
- Host: `localhost`
- Port: `5433`
- Database: `project_management`
- User: `postgres`

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to your local connection string. Do not commit `.env`.

```
DATABASE_URL="postgresql://postgres:<PASSWORD>@localhost:5433/project_management?schema=public"
```

3. Install dependencies:

```bash
npm install
```

4. Apply the checked-in migration:

```bash
npx prisma migrate deploy
```

(`prisma migrate dev` is also fine during development.)

5. Seed from the existing deterministic demo (`src/data/seed.ts` via `createInitialState()`):

```bash
npx prisma db seed
```

6. Run the app (API + Vite; `/api` is proxied):

```bash
npm run dev
```

```bash
npx prisma studio
```

The Vite UI is still in-memory. Reloading the app still resets `PlatformState`. API integration is the next stage.

## Reset local database

```bash
npx prisma migrate reset
```

This recreates the schema and runs the Prisma seed.

## AWS/CDK later

Do **not** add RDS/CDK/AWS SDK code in this stage. The same Prisma schema and migrations can later use a different `DATABASE_URL` (for example RDS) without changing domain logic.

## Data model rules

- Foreign keys are explicit and use `RESTRICT`; there are no broad cascading deletes.
- Soft deletes remain columns on activities/dependencies and version pictures.
- One current schedule version is enforced with a PostgreSQL partial unique index.
- One live dependency pair is enforced with a PostgreSQL partial unique index.
- Project membership is unique per `(project_id, user_id)`.
- Current-version identity remains: `schedules.current_version_id`, `schedule_versions.is_current`, and `schedules.version`.
- Comments are stored separately and are not part of schedule version pictures.
- `currentUserId`, recently opened projects, and theme remain client concerns.

## Important boundary

Stage 2 creates the durable schema and deterministic seed only. It does **not** expose the database to the browser. Do not put Prisma imports in React components.
