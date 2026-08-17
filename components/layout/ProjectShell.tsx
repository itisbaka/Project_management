"use client";

import {
  useEffect,
  useState,
} from "react";

import ProjectSidebar from "./ProjectSidebar";

interface ProjectShellProps {
  children: React.ReactNode;
  projectId: string;
}

export default function ProjectShell({
  children,
  projectId,
}: ProjectShellProps) {
  const [theme, setTheme] =
    useState<"dark" | "light">("dark");

  useEffect(() => {
    const savedTheme =
      window.localStorage.getItem("yula-theme");

    if (
      savedTheme === "light" ||
      savedTheme === "dark"
    ) {
      setTheme(savedTheme);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme =
      theme;

    window.localStorage.setItem(
      "yula-theme",
      theme
    );
  }, [theme]);

  return (
    <div className="app-shell">
      <header className="global-topbar">
        <div className="brand-area">
          <div className="yula-logo">
            YULA
            <span>YOUR MATTER</span>
          </div>
        </div>

        <div className="project-selector">
          <div className="project-icon">
            🏢
          </div>

          <div className="project-selector-info">
            <strong>
              895399 · Yula Globus - Neo
            </strong>

            <span>
              Construction Project
            </span>
          </div>

          <span className="project-chevron">
            ▾
          </span>
        </div>

        <div className="topbar-actions">
          <button
            className="icon-button"
            title="Help"
          >
            ?
          </button>

          <button
            className="theme-button"
            title={
              theme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            onClick={() =>
              setTheme(
                theme === "dark"
                  ? "light"
                  : "dark"
              )
            }
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>

          <button
            className="profile-button"
            title="Profile"
          >
            PG
          </button>
        </div>
      </header>

      <div className="application-body">
        <ProjectSidebar
          projectId={projectId}
        />

        <main className="application-content">
          {children}
        </main>
      </div>
    </div>
  );
}