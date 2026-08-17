"use client";

import Link from "next/link";

const PROJECT_ID = "895399";
const SCHEDULE_ID =
  "b09d03ef-501b-4027-b48a-6344f848f2e6";

export default function SchedulePage() {
  return (
    <main className="schedule-home">
      {/* =====================================================
          PAGE HEADER
          ===================================================== */}

      <section className="schedule-page-header">
        <div>
          <div className="schedule-eyebrow">
            Project / Schedule
          </div>

          <h1>Schedule</h1>

          <p>
            Manage construction schedules, plans and
            project timelines.
          </p>
        </div>

        <div className="schedule-header-actions">
          <button
            type="button"
            className="schedule-secondary-button"
            disabled
          >
            <span>↥</span>
            Import schedule
            <small>SOON</small>
          </button>

          <button
            type="button"
            className="schedule-primary-button"
            disabled
          >
            <span>＋</span>
            Create Plan
            <small>SOON</small>
          </button>
        </div>
      </section>

      {/* =====================================================
          FILTER / VIEW TOOLBAR
          ===================================================== */}

      <section className="schedule-toolbar">
        <div className="schedule-tabs">
          <button
            type="button"
            className="schedule-tab active"
          >
            All
          </button>

          <button
            type="button"
            className="schedule-tab"
          >
            Schedules
          </button>

          <button
            type="button"
            className="schedule-tab"
          >
            Plans
          </button>
        </div>

        <div className="schedule-toolbar-divider" />

        <label className="schedule-toggle">
          <input type="checkbox" />

          <span className="schedule-toggle-track">
            <span />
          </span>

          <span>Group connected timelines</span>
        </label>

        <div className="schedule-toolbar-spacer" />

        <button
          type="button"
          className="schedule-sort-button"
        >
          <span>↕</span>
          Date Created
          <span>⌄</span>
        </button>

        <button
          type="button"
          className="schedule-view-button active"
          aria-label="Grid view"
        >
          ▦
        </button>

        <button
          type="button"
          className="schedule-view-button"
          aria-label="List view"
        >
          ☷
        </button>
      </section>

      {/* =====================================================
          SCHEDULES
          ===================================================== */}

      <section className="schedule-section">
        <div className="schedule-section-heading">
          <div>
            <h2>Schedules</h2>

            <span className="schedule-count">1</span>
          </div>

          <span className="schedule-section-caption">
            Construction timelines
          </span>
        </div>

        <Link
          href={`/projects/${PROJECT_ID}/schedule/${SCHEDULE_ID}`}
          className="schedule-card"
        >
          <div className="schedule-card-preview">
            <div className="schedule-preview-header">
              <span />
              <span />
              <span />
            </div>

            <div className="schedule-preview-lines">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>

            <div className="schedule-preview-bars">
              <b />
              <b />
              <b />
            </div>

            <div className="schedule-version-badge">
              v7
            </div>
          </div>

          <div className="schedule-card-content">
            <div className="schedule-card-topline">
              <span className="schedule-type">
                SCHEDULE
              </span>

              <span className="schedule-status">
                Active
              </span>
            </div>

            <h3>
              Schedule Tracking on 25-07-2026
            </h3>

            <p>
              Construction schedule · Baseline R0
            </p>

            <div className="schedule-card-meta">
              <span>
                Updated Jul 25, 2026 at 6:02 PM
              </span>

              <span className="schedule-meta-dot">
                •
              </span>

              <span>
                by Ramesh Kethavath
              </span>
            </div>
          </div>

          <div className="schedule-card-arrow">
            <span>Open</span>
            <strong>→</strong>
          </div>
        </Link>
      </section>

      {/* =====================================================
          PLANS
          ===================================================== */}

      <section className="schedule-section plans-section">
        <div className="schedule-section-heading">
          <div>
            <h2>Plans</h2>

            <span className="schedule-count">
              0
            </span>
          </div>

          <span className="schedule-section-caption">
            Connected project plans
          </span>
        </div>

        <div className="empty-plans-card">
          <div className="empty-plans-icon">
            <span>▱</span>
          </div>

          <h3>No plans yet</h3>

          <p>
            Project plans will appear here when
            they are created and connected to a
            schedule.
          </p>

          <button
            type="button"
            disabled
            className="empty-plans-button"
          >
            Create a plan
            <small>SOON</small>
          </button>
        </div>
      </section>
    </main>
  );
}