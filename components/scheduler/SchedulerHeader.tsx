"use client";

interface SchedulerHeaderProps {}

export type SchedulerViewMode =
  | "split"
  | "list"
  | "gantt";

export default function SchedulerHeader(
  {}: SchedulerHeaderProps
) {
  return (
    <header
      className="scheduler-header"
      style={{
        position: "relative",
        zIndex: 50,
      }}
    >
      {/* =====================================================
          TOP HEADER
          ===================================================== */}

      <div className="scheduler-header-top">

        <div className="scheduler-heading">

          <button
            type="button"
            className="back-button"
            onClick={() =>
              window.history.back()
            }
            title="Back"
          >
            ←
          </button>

          <div>

            <div className="scheduler-breadcrumb">

              <span>
                Schedule
              </span>

              <span>
                /
              </span>

              <span>
                Construction Schedule
              </span>

            </div>

            <div className="scheduler-title-row">

              <h1>
                Yula Globus Neo
              </h1>

              <span className="live-schedule-badge">

                <span className="live-dot" />

                Live schedule

              </span>

            </div>

          </div>

        </div>

        <div className="scheduler-header-actions">

          <button
            type="button"
            className="scheduler-icon-action"
            title="Refresh"
            onClick={() =>
              window.location.reload()
            }
          >
            ⟳
          </button>

          <button
            type="button"
            className="secondary-action"
          >
            ⚙ Configure
          </button>

          <button
            type="button"
            className="primary-action"
          >
            <span>+</span>
            Add
          </button>

        </div>

      </div>

      {/* =====================================================
          KPI CARDS
          ===================================================== */}

      <div className="scheduler-kpi-grid">

        <div className="scheduler-kpi-card">

          <div className="kpi-icon kpi-purple">
            ▣
          </div>

          <div className="kpi-content">

            <span>
              Data Date
            </span>

            <strong>
              Jul 25, 2026
            </strong>

            <small>
              Current schedule
            </small>

          </div>

        </div>

        <div className="scheduler-kpi-card">

          <div className="kpi-icon kpi-green">
            ∿
          </div>

          <div className="kpi-content">

            <span>
              Status
            </span>

            <strong className="kpi-green-text">
              Active
            </strong>

            <small>
              Baseline schedule
            </small>

          </div>

        </div>

        <div className="scheduler-kpi-card">

          <div className="kpi-icon kpi-blue">
            ♙
          </div>

          <div className="kpi-content">

            <span>
              Version
            </span>

            <strong>
              R0 Baseline
            </strong>

            <small>
              Current baseline
            </small>

          </div>

        </div>

        <div className="scheduler-kpi-card">

          <div className="kpi-icon kpi-blue">
            ▤
          </div>

          <div className="kpi-content">

            <span>
              Total Activities
            </span>

            <strong>
              8,477
            </strong>

            <small>
              340 summary • 8,137 tasks
            </small>

          </div>

        </div>

        <div className="scheduler-kpi-card scheduler-progress-card">

          <div className="progress-ring">

            <div className="progress-ring-inner">

              <strong>
                0%
              </strong>

            </div>

          </div>

          <div className="kpi-content">

            <span>
              % Complete
            </span>

            <strong>
              0 Completed
            </strong>

            <small>
              8,477 Remaining
            </small>

          </div>

        </div>

      </div>

    </header>
  );
}