# Forma Scheduler

Yula's construction project scheduling platform: a Next.js app combining
`forma_scheduler`'s Gantt/activity scheduler with authentication and
reusable project templates merged in from the `project_management`
prototype.

## What's in here

**From `forma_scheduler` (base app, unchanged):**
- Activity grid + Gantt timeline scheduler (drag/resize, dependencies,
  milestones, progress, versions)
- Project shell, sidebar, top bar, dark theme
- Prisma models: `Project`, `Schedule`, `Activity`, `ActivityDependency`,
  versions, comments, references, resources
- Excel/MPP import tooling in `prisma/`

**Merged in from `project_management`:**
- Email/password authentication (signup, login, logout, session cookie),
  ported from its hand-rolled Express-style server to Next.js Route
  Handlers + middleware
- Project Templates: create a reusable template, add WBS activities to
  it, browse the template library (`/projects/templates` was previously
  a static "Coming soon" page)
- Light theme color palette (see "Themes" below)

## Architecture note (read this first)

`forma_scheduler` and `project_management` are built on **fundamentally
different stacks**: forma_scheduler is a Next.js App Router app; project_management
was a Vite SPA (React Router) backed by a separate hand-rolled Node HTTP
server. There's no way to "combine the folders" - the only coherent result is
one architecture. Per your instructions, forma_scheduler was kept as the base,
so project_management's auth and templates logic was **rewritten** as Next.js
API routes (`app/api/auth/*`, `app/api/templates`, `app/api/template-activities`)
and pages (`app/login`, `app/signup`), rather than copied. The behavior and
data model match the original; the transport layer doesn't.

## Authentication

Single system, ported from `project_management`'s `src/server/auth.ts` /
`crypto.ts`:
- Passwords hashed with `bcryptjs`
- Sessions are DB-backed rows (`Session` model) referenced by an
  HttpOnly cookie (`forma_session`), 7-day expiry
- `middleware.ts` redirects unauthenticated requests to `/login` for
  every route except `/login`, `/signup`, and `/api/auth/*`
- `lib/auth.ts` exports `getCurrentUser()` / `requireAuth()` for use in
  pages and API routes

There is currently **one flat role** per user (`role` column, default
`MEMBER`) rather than project_management's full multi-project
membership/invite system - forma_scheduler doesn't yet have a
multi-project data model to hang per-project membership off of. See
"Known gaps" below.

## Project Templates

Ported from `project_management`'s `ProjectTemplate` /
`TemplateSchedule` / `TemplateActivity` models and its
`ProjectTemplatesPage.tsx`. You can create a template, add WBS
activities (code, name, duration, milestone flag) to its schedule, and
browse the library at `/projects/templates`.

**Known gap in both source projects, preserved here rather than
invented:** neither codebase actually wires "create a project from a
template" through to real `Project`/`Schedule`/`Activity` rows -
`project_management`'s "Open Template" button had no handler either.
Templates are a standalone reusable library for now, not yet a project
creation wizard.

## Themes

- **Dark theme = forma_scheduler.** Untouched - same colors, Gantt bar
  styling, sidebar, etc.
- **Light theme = project_management.** `app/globals.css`'s
  `html[data-theme="light"]` block was previously incomplete (it only
  overrode background colors, leaving white/near-white text on light
  backgrounds - effectively broken). It's now filled in with
  `project_management`'s actual light palette (text, borders, accent,
  status colors), while forma_scheduler's own light-mode Gantt/timeline
  overrides (which project_management has no equivalent of) are kept
  as-is.
- Tailwind was enabled (`@import "tailwindcss";` in `globals.css`) with
  a `@theme` block mapping utility names (`bg-surface`, `text-ink`,
  `border-line`, `bg-accent`, ...) onto forma_scheduler's existing CSS
  variables. forma_scheduler's own components never used Tailwind
  classes, so this is additive; it exists so the ported
  `project_management` UI (login, signup, templates) renders correctly
  without a rewrite of its class names.

## Installation

```bash
npm install
```

### Environment variables

Copy the example and fill in a real Postgres connection string:

```bash
cp .env.example .env
```

| Variable       | Required | Notes                                   |
| -------------- | -------- | ---------------------------------------- |
| `DATABASE_URL` | Yes      | Postgres connection string (Prisma)      |

### Database setup

```bash
npx prisma generate
npx prisma migrate dev
```

> **Note:** `prisma generate` needs network access to
> `binaries.prisma.sh` to download its schema engine. If you're running
> in a network-restricted environment, allow that domain first.

Optionally load the original Excel/MPP-derived schedule demo data:

```bash
npx tsx prisma/seed.ts
```

Create a default login (email `admin@yula.local`, password
`change-this-password` - **change it after first login**):

```bash
npm run db:seed-users
```

Or just use the "Sign up" page to create your own account.

### Run

```bash
npm run dev
```

Open http://localhost:3000 - you'll land on `/login` until you sign in.

### Build

```bash
npm run build
npm run start
```

## Known gaps / remaining issues

- **Templates don't create projects.** As noted above, this gap exists
  in both source projects; wiring "instantiate a project from a
  template" would need a new `POST /api/projects` endpoint plus a
  project-creation UI, neither of which existed in either codebase.
- **No multi-project membership/roles.** `project_management` had
  `ProjectMember` with per-project roles and an invite workflow; that
  wasn't merged in because forma_scheduler's project model doesn't yet
  support multiple projects. `User.role` (`MEMBER`/`ADMIN`) is the only
  role concept currently present.
- **Pre-existing, unrelated type error:** `next build`'s type-check
  reports one error in
  `app/projects/[projectId]/schedule/[scheduleId]/page.tsx` (a
  `SchedulerActivity[]` vs `VisibleActivity[]` mismatch around
  `depth`). This exists unmodified in the original forma_scheduler
  upload - it's untouched by this merge and left as-is per "only fix
  issues introduced by the merge."
- **Prisma client must be regenerated locally.** The schema now
  includes `User`, `Session`, `ProjectTemplate`, `TemplateSchedule`,
  `TemplateActivity`, `TemplateDependency` in addition to
  forma_scheduler's original models. Run `npx prisma generate` (see
  above) before `npm run build`/`npm run dev` - the sandbox this merge
  was built in had no route to `binaries.prisma.sh`, so the generated
  client checked into `app/generated/prisma` still reflects the old
  schema until you regenerate it.
