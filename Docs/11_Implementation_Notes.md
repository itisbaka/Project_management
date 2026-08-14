# Implementation notes — Schedule Management demo (current behavior)

This file records **what the running in-memory demo currently does**. It does **not** close Open Questions or treat MVP choices as official SRS decisions.

OQ-001 through OQ-010 remain **Open**. Demo roles (Project Manager / Site Engineer / Viewer) remain **demo-only** until OQ-007 / RBAC is decided.

## Documentation pack

`Docs/README.txt` lists an Agile pack (`01_Product_Backlog.xlsx` … `10_Change_Log.xlsx`, plus Word specs). **Those files are not in this working copy.** This note is based only on the approved implementation in code (domain, engine, permissions, UI). Contents of the missing pack are not invented here.

## Information architecture (implemented)

```
Application
├── Dashboard          (accessible projects only)
└── Projects           (accessible projects only)
     └── Project (membership required)
          ├── Overview
          ├── Schedule
          │    ├── All
          │    ├── Schedules → Schedule Workspace (tree, Gantt, details: dates, deps, comments, history)
          │    │                 + Version history (read-only pictures)
          │    └── Plans     (lightweight CRUD; not an activity tree)
          └── Members        (project membership + role + effective permissions)
```

Activities, dependencies, comments, history, and plans are **not** top-level sidebar modules.

## Client-side security limitation (not production auth)

The demo keeps the full `PlatformState` (all users, projects, schedules, versions) in the browser via `PlatformProvider`.

Membership gates (`canAccessProject`, `requireProject`, `can`) prevent unauthorized access through **application helpers and routes**. That is **not** equivalent to production server-side authorization. A user with DevTools can still inspect in-memory state for other projects.

Do not attempt to “fix” this with more frontend hiding. Production backend authorization is a future architecture task.

**Stage 2:** PostgreSQL + Prisma schema/seed exist locally (`DATABASE_URL`).

**Stage 3:** A local HTTP API (`src/server`) loads a **user-scoped** slice from PostgreSQL, runs the existing engine, and persists in a transaction. `PlatformProvider` is a client cache over `/api`. The Vite UI no longer holds other users’ projects. There is still **no production auth**. AWS/CDK remains deferred.

## Project membership / access

- **Access:** `canAccessProject(state, userId, projectId)` — requires an **active** `ProjectMember`.
- Direct URLs to unassigned projects: generic “Access denied” (no project name) via `ProjectAccessGate`.
- Role is **per membership**, not global. The header switches **demo user**, not a global role.

Seed memberships (demo):

- A. Mehta — Tower PM, Riverside Site Engineer (no Hillview)
- P. Nair — Tower Site Engineer, Riverside PM
- S. Kumar — Hillview Viewer only

Membership add / role change / remove are audited in `membershipHistory`. Removed rows stay with status Removed. `Invited` / `Suspended` exist on the type but are unused.

## RBAC / permission model

`can(state, userId, permission, projectId)` is false if there is no access, then checks the demo role matrix.

| Permission | PM | Site Engineer | Viewer |
|---|---|---|---|
| activity.view, view_history | yes | yes | yes |
| activity.create, edit, delete, restore, manage_dependencies | yes | no | no |
| activity.update_progress | yes | yes | no |
| activity.comment | yes | yes | no |
| plan.view | yes | yes | yes |
| plan.create, edit, archive | yes | no | no |
| member.view | yes | yes | yes |
| member.manage | yes | no | no |

`canPatchActivity` splits patches: structure/dates/milestone/critical need `activity.edit`; percent/status need `activity.update_progress` **or** `activity.edit`.

Reads (lists, version pictures) use **membership**, not a separate `activity.view` check. All demo roles already have `activity.view`.

### Update Schedule / `commitSchedule` permission (product decision still open)

**No dedicated commit permission was added.** `commitSchedule` allows the current user if they have **`activity.edit` OR `activity.update_progress`** on that project, after membership is verified.

That means:

- Project Manager: can commit
- **Site Engineer: can commit** (because they have `activity.update_progress`)
- Viewer: cannot commit
- Non-member: `ACCESS_DENIED` (known schedule id does not bypass membership)

Whether Site Engineer **should** be allowed to create `ScheduleVersion` rows is **not closed in approved requirements (OQ-007)**. The demo currently allows it. Do not change this silently.

## Activity hierarchy and CRUD

- Activities belong to a `schedule_id` (project → schedule → activities).
- Self-referencing `parent_id`. Sibling/child/root create is supported. Milestones cannot have children; groups cannot be converted to milestones.
- **Create / edit / delete / restore** go through the engine with the permissions above.
- **Soft delete:** selected leaf, or subtree after confirm. Dependencies on deleted activities are **soft-deactivated**. Comments and history are kept.
- **Restore:** restores that activity only; previously deactivated dependencies are **not** recreated. If the parent is missing/deleted/milestone, restore as root.

## Dates

- **`start_date` / `finish_date`:** current / forecast working dates. Gantt, duration, and rollups use these only.
- **`planned_start` / `planned_finish`:** planning reference. **Not a baseline.** Not used by Gantt or rollups. Seed/create copies current dates into planned; either side may be null independently except finish-before-start when both are set.
- **`actual_start` / `actual_finish`:** site dates when known. **Never auto-filled from percent complete.**
- Duration is derived from current dates (calendar days). Remaining duration is a UI derivation from duration and percent, not a stored field.
- Milestones: start === finish on current dates.
- Parent/group current dates, percent, and status **cannot be edited**; they roll up from children.

## Dependencies

Stored relationship only: **FS | SS | FF | SF**, integer **`lag_days`** (negative = lead). **No CPM. Activities are not auto-moved** when a dependency or lag is added.

- One **active** A→B pair.
- Cycle prevention on add / re-parent related checks.
- Remove **soft-deletes** the dependency row and writes `dependency.removed`.
- No in-place `updateDependency` (change type/lag = remove + add).

## Rollups (demo)

Parent percent complete = duration-weighted average of immediate children’s rolled-up percent (OQ-003 **Open** — not an industry claim). Parent status/dates/duration/critical also roll up. Parent planned/actual are **not** rolled up (no formula was approved).

## Audit / history

`ActivityHistory` is append-only (who / what / when / old / new). Actions include activity created/edited/deleted/restored, progress/status/dates/parent, dependency added/removed, comment added, and `schedule.committed`.

There is **no API to edit or delete** history rows. `owner.changed` exists on the type; Activity has no owner field (unused).

`schedule.committed` is a **schedule-level** row: `activity_id` is null; `new_value` is `{versionId}|{label}` — **not** a dump of the snapshot.

## Comments

`ActivityComment` lives on the live activity. Requires `activity.comment`. Writes `comment.added` history.

Comments are **not** part of `ScheduleVersion` / `ActivityVersion` / `DependencyVersion`. Comments **do not** mark the schedule dirty.

## Versioning

Authoritative model:

- **Live** `Activity` / `ActivityDependency` = working schedule.
- **`ScheduleVersion`** → `ActivityVersion[]` + `DependencyVersion[]` = committed **picture** (immutable after create; later live edits do not mutate old rows).
- History is the audit log, not the picture.

### Version identity (fields kept; not redesigned)

| Field | Purpose |
|---|---|
| `Schedule.current_version_id` | **Authoritative pointer** to the current `ScheduleVersion` |
| `ScheduleVersion.is_current` | Flag; **exactly one** true row per schedule; that row’s `id` must equal `current_version_id` |
| `Schedule.version` | **Display label** copied from the current version’s `version_label` on commit (e.g. `v3.2`) |

Commit (when dirty) sets all three together. Tests assert the invariant on seed and after commit. Fields were not removed.

### Update Schedule / dirty state

Dirty = fingerprint of live activity + dependency pictures ≠ current version pictures. **Comments are ignored.**

- If working schedule **equals** the current committed picture: Update Schedule is a **no-op** (success, **no new version**, no extra `schedule.committed` row).
- If it **differs**: validate working activities, then atomically append **one** new `ScheduleVersion` (previous `is_current` → false), pictures, and one `schedule.committed` audit row. Live rows are not replaced.
- Individual edits **do not** create versions.

Version numbering: increment `version_number`; bump `v{major}.{minor}` label when the current label matches that pattern (seed Tower `v3.2` → `v3.3`).

### Version history UI

Workspace panel: Current vs Previous (Previous omitted if only one version). Opening a version shows a **read-only picture** from version tables, not live rows. Access uses `versionsForSchedule` / `scheduleVersionPicture` + membership. **Compare and restore-from-version are not implemented** (Compare remains Coming soon).

## Plans (MVP)

Documentation-level artifact: `project_id`, optional `schedule_id`, name, description, Draft/Active/Archived. Archive uses `plan.archive`. Plans are **not** activity schedules and have **no** progress calculations. Advanced plan workflows are deferred.

## Intentional limitations (do not claim these exist)

- **planned ≠ baseline**
- **No CPM**, no automatic date movement, no auto critical path (critical is a stored flag + rollup of that flag)
- **No resources**, labour, materials, equipment
- **No documents / RFIs**
- **No Prisma / backend persistence**
- **No version compare / restore / baseline**
- **No parent planned/actual rollups**
- **No dependency scheduling semantics** (type and lag are stored only)
- Import schedule: Coming soon
- Demo rollup formula is not a closed construction-industry rule (OQ-003)
