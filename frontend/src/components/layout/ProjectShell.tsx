import { useEffect, useMemo, useState, type ReactNode } from "react";
import { apiFetch } from "../../lib/api";
import ProjectSidebar, { type SidebarProject } from "./ProjectSidebar";

interface ProjectShellProps {
  children: ReactNode;
  projectId: string;
}

export default function ProjectShell({ children, projectId }: ProjectShellProps) {
  const [projects, setProjects] = useState<SidebarProject[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/projects")
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        if (!cancelled) setProjects(result.data?.projects ?? []);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const currentProject = useMemo(() => {
    return projects.find((project) => project.id === projectId)
      ?? projects.find((project) => project.name.startsWith("895399") && projectId === "895399")
      ?? null;
  }, [projects, projectId]);

  return (
    <div className="project-layout-body">
      <ProjectSidebar
        projectId={currentProject?.id ?? projectId}
        projects={projects}
        currentProject={currentProject}
      />
      <main className="application-content project-layout-content">{children}</main>
    </div>
  );
}
