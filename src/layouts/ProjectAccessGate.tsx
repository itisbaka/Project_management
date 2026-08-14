import { Outlet, useParams } from "react-router-dom";
import { usePlatform } from "../app/PlatformProvider";
import { canAccessProject } from "../permissions/permissions";

export function ProjectAccessGate() {
  const { projectId } = useParams();
  const { state, currentUser } = usePlatform();

  if (!projectId || !canAccessProject(state, currentUser.id, projectId)) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="max-w-md rounded-lg border border-line bg-surface p-6 text-center">
          <h1 className="text-base font-semibold text-ink">Access denied</h1>
          <p className="mt-2 text-sm text-ink-secondary">You do not have access to this project.</p>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
