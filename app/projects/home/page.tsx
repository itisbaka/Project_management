import Link from "next/link";
import YulaTopBar from "@/components/layout/YulaTopBar";

export default function MyHomePage() {
  return (
    <div className="projects-application">

      <YulaTopBar />

      <main className="my-home-page">

        <div className="page-intro">
          <span className="eyebrow">
            YULA WORKSPACE
          </span>

          <h1>
            My Home
          </h1>

          <p>
            Your projects, schedules and recent
            construction activity in one place.
          </p>
        </div>

        <section className="home-command-grid">

          <Link
            href="/projects/895399/home"
            className="home-command-card primary"
          >
            <span className="command-icon">
              🏢
            </span>

            <div>
              <strong>
                Yula Globus - Neo
              </strong>

              <span>
                Open project workspace
              </span>
            </div>

            <b>→</b>
          </Link>

          <div className="home-command-card">
            <span className="command-icon">
              📅
            </span>

            <div>
              <strong>
                Schedule updates
              </strong>

              <span>
                Review your latest schedule activity
              </span>
            </div>

            <b>→</b>
          </div>

          <div className="home-command-card">
            <span className="command-icon">
              ✓
            </span>

            <div>
              <strong>
                Assigned work
              </strong>

              <span>
                Tasks requiring your attention
              </span>
            </div>

            <b>→</b>
          </div>

        </section>

        <section className="home-section">

          <div className="section-heading">
            <div>
              <h2>
                Recent projects
              </h2>

              <p>
                Projects you have recently accessed
              </p>
            </div>

            <Link href="/projects">
              View all
            </Link>
          </div>

          <div className="recent-project-card">

            <div className="recent-project-icon">
              Y
            </div>

            <div className="recent-project-info">
              <strong>
                895399-Yula Globus - Neo
              </strong>

              <span>
                Kokapet · Hyderabad
              </span>
            </div>

            <span className="project-status">
              Active
            </span>

            <Link
              href="/projects/895399/home"
              className="open-project"
            >
              Open →
            </Link>

          </div>

        </section>

      </main>

    </div>
  );
}