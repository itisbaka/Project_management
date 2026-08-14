import { useParams, useSearchParams } from "react-router-dom";
import { usePlatform } from "../app/PlatformProvider";
import { ScheduleWorkspace } from "../features/schedule/components/ScheduleWorkspace";

export function ScheduleWorkspacePage() {
  const { projectId, scheduleId } = useParams();
  const [params] = useSearchParams();
  const { projectById, schedulesForProject } = usePlatform();
  const project = projectId ? projectById(projectId) : undefined;
  const schedule = schedulesForProject(projectId ?? "").find((s) => s.id === scheduleId);

  if (!project || !schedule) {
    return <div className="p-8 text-sm text-ink-secondary">You do not have access to this project.</div>;
  }

  return (
    <ScheduleWorkspace key={schedule.id} project={project} schedule={schedule} initialActivityId={params.get("activity")} />
  );
}
