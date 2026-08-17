"use client";

import Link from "next/link";

export default function ProjectHomePage() {
  const projectId =
    "895399";

  const scheduleId =
    "b09d03ef-501b-4027-b48a-6344f848f2e6";

  return (
    <div className="project-home">
      <div className="project-home-heading">
        <h1>
          Welcome, Praneeth
        </h1>

        <p>
          Here's what's happening on your
          project today.
        </p>
      </div>

      <div className="project-location">
        Kokapet
        <br />
        Khanapur
        <br />
        Hyderabad, TG
        <br />
        500075 IN
      </div>

      <div className="project-dashboard">
        {/* PROJECT PROGRESS */}

        <section className="dashboard-card progress-card">
          <div className="card-header">
            <h2>
              Project progress
            </h2>
          </div>

          <div className="progress-summary">
            <div>
              <span>
                0 of 3 milestones completed
              </span>

              <strong>
                1,163 days left in this project
              </strong>
            </div>

            <div className="target-date">
              <span>
                Target completion date
              </span>

              <strong>
                Oct 18, 2029
              </strong>
            </div>
          </div>

          <div className="milestone-area">
            <div className="milestone-tooltip">
              <strong>
                Block B Transfer Slab Completion
              </strong>

              <span>
                Sep 1, 2026
              </span>
            </div>

            <div className="progress-track-large">
              <div className="progress-fill-large" />

              <div className="milestone-marker">
                ◉
              </div>

              <div className="milestone-count">
                2
              </div>
            </div>
          </div>

          <div className="card-footer-link">
            View milestones
          </div>
        </section>

        {/* BOOKMARKS */}

        <section className="dashboard-card bookmarks-card">
          <div className="card-header">
            <h2>Bookmarks</h2>

            <div>
              <button>✎</button>
              <button>+</button>
            </div>
          </div>

          <div className="empty-dashboard">
            <strong>
              No bookmarks yet
            </strong>

            <p>
              Add bookmarks to quickly
              access your favorite websites.
            </p>
          </div>
        </section>

        {/* ASSIGNED */}

        <section className="dashboard-card assigned-card">
          <div className="card-header">
            <h2>
              Assigned to me
            </h2>
          </div>

          <div className="assignment-tabs">
            <button>
              Assigned to me
            </button>

            <button>
              Assigned to my company
            </button>

            <button>
              Assigned to my role
            </button>
          </div>

          <div className="legend">
            <span>● Overdue</span>
            <span>● Due in 7 days</span>
            <span>● Due after 7 days</span>
            <span>● No due date</span>
          </div>

          <div className="forms-label">
            Forms 133
          </div>

          <div className="forms-progress">
            <div className="forms-overdue">
              112
            </div>

            <div className="forms-due">
              2
            </div>

            <div className="forms-none">
              19
            </div>
          </div>
        </section>

        {/* WORK STATUS */}

        <section className="dashboard-card work-status-card">
          <div className="card-header">
            <h2>
              Work status
            </h2>
          </div>

          <Link href="#">
            <span>♧</span>
            1 ongoing issue
            <span>›</span>
          </Link>

          <Link href="#">
            <span>▣</span>
            138 forms in progress
            <span>›</span>
          </Link>
        </section>

        {/* RECENT */}

        <section className="dashboard-card recent-card">
          <div className="card-header">
            <h2>
              Recent activity
            </h2>
          </div>

          <select defaultValue="all">
            <option value="all">
              View all
            </option>
          </select>
        </section>
      </div>
    </div>
  );
}