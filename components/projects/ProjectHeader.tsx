"use client";

import Link from "next/link";

interface ProjectHeaderProps {
  projectId: string;
  projectName: string;
}

export default function ProjectHeader({
  projectId,
  projectName,
}: ProjectHeaderProps) {
  return (
    <div className="project-header">
      <div className="project-header-left">
        <div className="project-thumbnail">
          🏢
        </div>

        <Link
          href={`/projects/${projectId}/home`}
          className="project-name"
        >
          {projectName}
        </Link>

        <span className="project-dropdown">
          ▾
        </span>
      </div>

      <div className="project-header-right">
        <button className="project-header-icon">
          ✦
        </button>

        <button className="project-header-help">
          ?
        </button>

        <div className="project-user">
          PG
        </div>

        <span>▾</span>
      </div>
    </div>
  );
}