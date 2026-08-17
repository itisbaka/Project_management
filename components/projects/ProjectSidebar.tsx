"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface ProjectSidebarProps {
  projectId: string;
}

const mainNavigation = [
  {
    label: "Home",
    icon: "⌂",
    path: "home",
  },
  {
    label: "Sheets",
    icon: "▤",
  },
  {
    label: "Files",
    icon: "□",
  },
  {
    label: "Specifications",
    icon: "≡",
  },
  {
    label: "Issues",
    icon: "✓",
  },
  {
    label: "Forms",
    icon: "▣",
  },
  {
    label: "Photos",
    icon: "▧",
  },
  {
    label: "RFIs",
    icon: "▱",
  },
  {
    label: "Submittals",
    icon: "⇩",
  },
  {
    label: "Meetings",
    icon: "◫",
  },
  {
    label: "Correspondence",
    icon: "✉",
  },
  {
    label: "Schedule",
    icon: "☷",
    path: "schedule",
  },
  {
    label: "Assets",
    icon: "♧",
  },
];

const secondaryNavigation = [
  {
    label: "Reports",
    icon: "▥",
  },
  {
    label: "Members",
    icon: "♙",
  },
  {
    label: "Bridge",
    icon: "⇄",
  },
];

export default function ProjectSidebar({
  projectId,
}: ProjectSidebarProps) {
  const pathname = usePathname();

  function isActive(path?: string) {
    if (!path) {
      return false;
    }

    return pathname.includes(
      `/projects/${projectId}/${path}`
    );
  }

  return (
    <aside className="project-sidebar">
      <nav className="project-sidebar-main">
        {mainNavigation.map((item) => {
          const active = isActive(item.path);

          const href = item.path
            ? `/projects/${projectId}/${item.path}`
            : "#";

          return (
            <Link
              key={item.label}
              href={href}
              className={`sidebar-item ${
                active ? "active" : ""
              }`}
            >
              <span className="sidebar-icon">
                {item.icon}
              </span>

              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-divider" />

      <nav className="project-sidebar-secondary">
        {secondaryNavigation.map(
          (item) => (
            <Link
              key={item.label}
              href="#"
              className="sidebar-item"
            >
              <span className="sidebar-icon">
                {item.icon}
              </span>

              <span>{item.label}</span>
            </Link>
          )
        )}
      </nav>
    </aside>
  );
}