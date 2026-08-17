import { useState } from "react";
import { useParams } from "react-router-dom";
import { usePlatform } from "../app/PlatformProvider";
import { DEMO_ROLE_LABELS, permissionsFor } from "../permissions/permissions";
import { fmtDateTime } from "../features/schedule/utils/dates";
import { ProjectRole, MemberStatus, type Permission, type ProjectMember } from "../types/domain";

const PERMISSION_LABELS: { key: Permission; label: string }[] = [
  { key: "activity.view", label: "View schedule / activities" },
  { key: "activity.create", label: "Create activity" },
  { key: "activity.edit", label: "Edit activity" },
  { key: "activity.delete", label: "Delete activity" },
  { key: "activity.restore", label: "Restore activity" },
  { key: "activity.update_progress", label: "Update progress" },
  { key: "activity.manage_dependencies", label: "Manage dependencies" },
  { key: "activity.comment", label: "Add comments" },
  { key: "activity.view_history", label: "View history" },
  { key: "plan.view", label: "View plans" },
  { key: "plan.create", label: "Create plan" },
  { key: "plan.edit", label: "Edit plan" },
  { key: "plan.archive", label: "Archive plan" },
  { key: "member.view", label: "View members" },
  { key: "member.manage", label: "Manage members" },
];

export function MembersPage() {
  const { projectId } = useParams();
  const platform = usePlatform();
  const project = projectId ? platform.projectById(projectId) : undefined;
  const members = projectId ? platform.membersForProject(projectId) : [];
  const active = members.filter((m) => m.status === MemberStatus.ACTIVE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const selected = members.find((m) => m.id === selectedId);

  if (!project || !projectId) {
    return <div className="p-8 text-sm text-ink-secondary">You do not have access to this project.</div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-ink">Members</h1>
            <p className="text-sm text-ink-secondary">
              {project.name} · {active.length} active
            </p>
          </div>
          {platform.can("member.manage", project.id) && (
            <button type="button" onClick={() => setAddOpen(true)} className="rounded-md bg-ink px-3 py-1.5 text-sm text-white hover:bg-ink-hover">
              Add Member
            </button>
          )}
        </div>
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-elevated text-left text-xs text-ink-muted">
              <tr>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Email</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Joined</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const user = platform.state.users.find((u) => u.id === m.user_id);
                return (
                  <tr
                    key={m.id}
                    onClick={() => setSelectedId(m.id)}
                    className={"cursor-pointer border-t border-line-soft hover:bg-elevated " + (selectedId === m.id ? "bg-selection" : "")}
                  >
                    <td className="px-4 py-3 font-medium text-ink">{user?.name ?? m.user_id}</td>
                    <td className="px-4 py-3 text-ink-secondary">{user?.email ?? "—"}</td>
                    <td className="px-4 py-3">{DEMO_ROLE_LABELS[m.role]}</td>
                    <td className="px-4 py-3">{m.status}</td>
                    <td className="px-4 py-3 text-ink-secondary">{fmtDateTime(m.joined_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-ink-muted">Demo roles only. Final production roles are not decided (OQ-007).</p>
      </div>
      {selected && (
        <MemberDetails
          member={selected}
          projectName={project.name}
          projectId={project.id}
          onClose={() => setSelectedId(null)}
        />
      )}
      {addOpen && <AddMemberModal projectId={project.id} onClose={() => setAddOpen(false)} />}
    </div>
  );
}

function MemberDetails({
  member,
  projectName,
  projectId,
  onClose,
}: {
  member: ProjectMember;
  projectName: string;
  projectId: string;
  onClose: () => void;
}) {
  const platform = usePlatform();
  const user = platform.state.users.find((u) => u.id === member.user_id);
  const perms = permissionsFor(member.role);
  const recent = platform.state.history
    .filter((h) => h.user_id === member.user_id && h.project_id === projectId)
    .slice(-8)
    .reverse();

  return (
    <aside className="w-full shrink-0 overflow-y-auto border-t border-line bg-surface p-5 lg:w-[340px] lg:border-t-0 lg:border-l">
      <div className="mb-4 flex justify-between">
        <h2 className="font-semibold text-ink">{user?.name}</h2>
        <button type="button" onClick={onClose} className="text-xs text-ink-muted">
          Close
        </button>
      </div>
      <h3 className="text-xs font-semibold uppercase text-ink-muted">General</h3>
      <dl className="mt-2 space-y-1 text-sm text-ink-secondary">
        <div>Email {user?.email}</div>
        <div>Role {DEMO_ROLE_LABELS[member.role]}</div>
        <div>Status {member.status}</div>
        <div>Joined {fmtDateTime(member.joined_at)}</div>
      </dl>
      <h3 className="mt-5 text-xs font-semibold uppercase text-ink-muted">Project access</h3>
      <p className="mt-2 text-sm text-ink-secondary">
        {projectName} · {DEMO_ROLE_LABELS[member.role]}
      </p>
      <h3 className="mt-5 text-xs font-semibold uppercase text-ink-muted">Effective permissions</h3>
      <p className="mt-1 text-[11px] text-ink-muted">From the centralized permission matrix for this project role.</p>
      <ul className="mt-2 space-y-1 text-sm">
        {PERMISSION_LABELS.map((p) => (
          <li key={p.key} className={perms.includes(p.key) ? "text-ink" : "text-ink-muted"}>
            {perms.includes(p.key) ? "Yes" : "No"} — {p.label}
          </li>
        ))}
      </ul>
      <h3 className="mt-5 text-xs font-semibold uppercase text-ink-muted">Recent activity</h3>
      {recent.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">No audit records for this member in this project.</p>
      ) : (
        <ul className="mt-2 space-y-2 text-xs text-ink-secondary">
          {recent.map((h) => (
            <li key={h.id}>
              {fmtDateTime(h.created_at)} · {h.action}
              {h.old_value || h.new_value ? ` (${h.old_value ?? "—"} → ${h.new_value ?? "—"})` : ""}
            </li>
          ))}
        </ul>
      )}
      {platform.can("member.manage", projectId) && member.status === MemberStatus.ACTIVE && member.user_id !== platform.currentUser.id && (
        <div className="mt-6 space-y-2">
          <select
            value={member.role}
            onChange={(e) => void platform.changeMemberRole(member.id, e.target.value as ProjectRole)}
            className="w-full rounded-md border border-line px-2 py-1.5 text-sm"
          >
            {Object.values(ProjectRole).map((r) => (
              <option key={r} value={r}>
                {DEMO_ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void platform.removeProjectMember(member.id)}
            className="text-sm text-red-600"
          >
            Remove from project
          </button>
        </div>
      )}
    </aside>
  );
}

function AddMemberModal({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const platform = usePlatform();
  const existing = new Set(
    platform.membersForProject(projectId).filter((m) => m.status === MemberStatus.ACTIVE).map((m) => m.user_id),
  );
  const candidates = platform.state.users.filter((u) => !existing.has(u.id));
  const [userId, setUserId] = useState(candidates[0]?.id ?? "");
  const [role, setRole] = useState<ProjectRole>(ProjectRole.VIEWER);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-overlay p-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-5">
        <h3 className="font-semibold text-ink">Add Member</h3>
        {candidates.length === 0 ? (
          <p className="mt-3 text-sm text-ink-secondary">All demo users are already members of this project.</p>
        ) : (
          <div className="mt-3 space-y-3">
            <select value={userId} onChange={(e) => setUserId(e.target.value)} className="w-full rounded-md border border-line bg-surface px-2 py-2 text-sm">
              {candidates.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.email}
                </option>
              ))}
            </select>
            <select value={role} onChange={(e) => setRole(e.target.value as ProjectRole)} className="w-full rounded-md border border-line bg-surface px-2 py-2 text-sm">
              {Object.values(ProjectRole).map((r) => (
                <option key={r} value={r}>
                  {DEMO_ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            {error && <p className="text-sm text-danger">{error}</p>}
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-sm text-ink-secondary hover:text-ink">
            Cancel
          </button>
          {candidates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                void platform.addProjectMember({ project_id: projectId, user_id: userId, role }).then((r) => {
                  if (!r.ok) setError(r.error);
                  else onClose();
                });
              }}
              className="rounded-md bg-ink px-3 py-1.5 text-sm text-white hover:bg-ink-hover"
            >
              Add
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
