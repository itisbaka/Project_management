"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface ProjectSidebarProps {
  projectId: string;
}

interface NavigationItem {
  label: string;
  icon: string;
  href: string;
  comingSoon?: boolean;
}

export default function ProjectSidebar({
  projectId,
}: ProjectSidebarProps) {
  const pathname = usePathname();

  const base = `/projects/${projectId}`;

  const mainItems: NavigationItem[] = [
    {
      label: "Home",
      icon: "⌂",
      href: `${base}/home`,
    },
    {
      label: "Sheets",
      icon: "▤",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Files",
      icon: "▱",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Specifications",
      icon: "≡",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Issues",
      icon: "✓",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Forms",
      icon: "▣",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Photos",
      icon: "▧",
      href: "#",
      comingSoon: true,
    },
    {
      label: "RFIs",
      icon: "◇",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Submittals",
      icon: "⇩",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Meetings",
      icon: "▦",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Correspondence",
      icon: "✉",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Schedule",
      icon: "▥",
      href: `${base}/schedule`,
    },
    {
      label: "Assets",
      icon: "♧",
      href: "#",
      comingSoon: true,
    },
  ];

  const managementItems: NavigationItem[] = [
    {
      label: "Reports",
      icon: "▥",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Members",
      icon: "♙",
      href: "#",
      comingSoon: true,
    },
    {
      label: "Messages",
      icon: "✦",
      href: "#",
      comingSoon: true,
    },
  ];

  function isActive(item: NavigationItem) {
    if (item.label === "Schedule") {
      return pathname.includes("/schedule");
    }

    if (item.label === "Home") {
      return pathname.endsWith("/home");
    }

    return false;
  }

  function renderItem(item: NavigationItem) {
    const active = isActive(item);

    if (item.comingSoon) {
      return (
        <div
          key={item.label}
          className="sidebar-item sidebar-item-disabled"
          title={`${item.label} - Coming soon`}
        >
          <span className="sidebar-icon">
            {item.icon}
          </span>

          <span className="sidebar-label">
            {item.label}
          </span>

          <span className="coming-soon-badge">
            Soon
          </span>
        </div>
      );
    }

    return (
      <Link
        key={item.label}
        href={item.href}
        className={`sidebar-item ${
          active ? "sidebar-item-active" : ""
        }`}
      >
        <span className="sidebar-icon">
          {item.icon}
        </span>

        <span className="sidebar-label">
          {item.label}
        </span>
      </Link>
    );
  }

  return (
    <aside className="project-sidebar">
      <div className="sidebar-scroll">
        <div className="sidebar-section">
          <div className="sidebar-section-title">
            PROJECT
          </div>

          {mainItems.map(renderItem)}
        </div>

        <div className="sidebar-divider" />

        <div className="sidebar-section">
          <div className="sidebar-section-title">
            MANAGEMENT
          </div>

          {managementItems.map(renderItem)}
        </div>
      </div>

      <div className="sidebar-footer">
        <div className="sidebar-status">
          <span className="status-dot" />

          <span>
            Local development
          </span>
        </div>

        <div className="sidebar-version">
          Yula Project Platform · v0.1
        </div>
      </div>
    </aside>
  );
}