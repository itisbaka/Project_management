"use client";

import Link from "next/link";
import { useState } from "react";
import YulaTopBar from "@/components/layout/YulaTopBar";

const project = {
  id: "895399",
  name: "895399 - Yula Globus - Neo",
  location: "Kokapet · Hyderabad",
  status: "Active",
};

const templates = [
  {
    name: "Club Neo",
    description: "Residential construction project",
  },
  {
    name: "Sky Office",
    description: "Commercial office project",
  },
  {
    name: "Skydeck",
    description: "Mixed-use development project",
  },
];

export default function HomePage() {
  const [activeSection, setActiveSection] = useState<
    "home" | "projects" | "templates"
  >("home");

  return (
    <div className="workspace-page">
      <YulaTopBar />

      <main className="workspace-content">
        {/* Header */}
        <section className="workspace-header">
          <div>
            <div className="workspace-eyebrow">
              YULA WORKSPACE
            </div>

            <h1>Welcome, Praneeth</h1>

            <p>
              Your projects, schedules and construction
              activity in one place.
            </p>
          </div>
        </section>

        {/* Main navigation cards */}
        {/* Workspace navigation */}
<div className="workspace-segmented-nav">
  <button
    className={
      activeSection === "home"
        ? "workspace-segment active"
        : "workspace-segment"
    }
    onClick={() => setActiveSection("home")}
  >
    MY HOME
  </button>

  <button
    className={
      activeSection === "projects"
        ? "workspace-segment active"
        : "workspace-segment"
    }
    onClick={() => setActiveSection("projects")}
  >
    PROJECTS
  </button>

  <button
    className={
      activeSection === "templates"
        ? "workspace-segment active"
        : "workspace-segment"
    }
    onClick={() => setActiveSection("templates")}
  >
    PROJECT TEMPLATES
  </button>
</div>

        {/* My Home */}
        {activeSection === "home" && (
          <section className="workspace-section">
            <div className="workspace-section-heading">
              <div>
                <h2>My Home</h2>
                <p>
                  Your construction workspace at a glance.
                </p>
              </div>
            </div>

            <div className="home-overview-grid">
              <Link
                href={`/projects/${project.id}/home`}
                className="home-project-card primary"
              >
                <div className="home-card-top">
                  <div className="home-card-icon">
                    Y
                  </div>

                  <span className="home-card-arrow">
                    →
                  </span>
                </div>

                <strong>{project.name}</strong>

                <span>
                  Open project workspace
                </span>
              </Link>

              <Link
                href={`/projects/${project.id}/schedule`}
                className="home-project-card"
              >
                <div className="home-card-top">
                  <div className="home-card-icon">
                    ▣
                  </div>

                  <span className="home-card-arrow">
                    →
                  </span>
                </div>

                <strong>Schedule Updates</strong>

                <span>
                  Review the latest schedule activity
                </span>
              </Link>

              <div className="home-project-card">
                <div className="home-card-top">
                  <div className="home-card-icon">
                    ✓
                  </div>

                  <span className="home-card-arrow">
                    →
                  </span>
                </div>

                <strong>Assigned Work</strong>

                <span>
                  Tasks requiring your attention
                </span>
              </div>
            </div>

            <div className="workspace-section-heading recent-heading">
              <div>
                <h2>Recent Projects</h2>
                <p>
                  Projects you have recently accessed.
                </p>
              </div>

              <button
                className="text-action"
                onClick={() =>
                  setActiveSection("projects")
                }
              >
                View all →
              </button>
            </div>

            <Link
              href={`/projects/${project.id}/home`}
              className="recent-project-row"
            >
              <div className="recent-project-icon">
                Y
              </div>

              <div className="recent-project-info">
                <strong>{project.name}</strong>
                <span>{project.location}</span>
              </div>

              <span className="status-pill">
                {project.status}
              </span>

              <span className="recent-open">
                Open →
              </span>
            </Link>
          </section>
        )}

        {/* Projects */}
        {activeSection === "projects" && (
          <section className="workspace-section">
            <div className="workspace-section-heading">
              <div>
                <h2>Projects</h2>
                <p>
                  All projects available in your workspace.
                </p>
              </div>

              <button className="primary-action">
                + New Project
              </button>
            </div>

            <div className="projects-modern-table">
              <div className="projects-modern-header">
                <span>PROJECT</span>
                <span>LOCATION</span>
                <span>STATUS</span>
                <span>ACTION</span>
              </div>

              <Link
                href={`/projects/${project.id}/home`}
                className="projects-modern-row"
              >
                <div className="modern-project-name">
                  <div className="recent-project-icon">
                    Y
                  </div>

                  <div>
                    <strong>{project.name}</strong>
                    <span>895399</span>
                  </div>
                </div>

                <span>{project.location}</span>

                <span className="status-pill">
                  Active
                </span>

                <span className="recent-open">
                  Open →
                </span>
              </Link>
            </div>
          </section>
        )}

        {/* Templates */}
        {activeSection === "templates" && (
          <section className="workspace-section">
            <div className="workspace-section-heading">
              <div>
                <h2>Project Templates</h2>
                <p>
                  Start your next project with a predefined
                  structure.
                </p>
              </div>
            </div>

            <div className="template-grid">
              {templates.map((template) => (
                <button
                  key={template.name}
                  className="template-card"
                  onClick={() =>
                    alert(
                      `${template.name} template selected`
                    )
                  }
                >
                  <div className="template-preview">
                    <div className="template-building">
                      ▥
                    </div>
                  </div>

                  <div className="template-content">
                    <strong>{template.name}</strong>

                    <span>
                      {template.description}
                    </span>

                    <span className="template-action">
                      Use template →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}