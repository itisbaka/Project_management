"use client";

import { useState } from "react";

import type {
  SchedulerActivity,
} from "@/types/scheduler";

interface ActivityDetailsPanelProps {
  activity: SchedulerActivity | null;
  onClose: () => void;
}

function formatDate(value: string | null) {
  if (!value) {
    return "Unspecified";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unspecified";
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDependency(
  activity: SchedulerActivity,
  type: "predecessor" | "successor"
) {
  const dependencies =
    type === "predecessor"
      ? activity.predecessors
      : activity.successors;

  if (!dependencies || dependencies.length === 0) {
    return "Unspecified";
  }

  return (
    <div className="dependency-list">
      {dependencies.map((dependency) => {
        const related =
          type === "predecessor"
            ? dependency.predecessor
            : dependency.successor;

        if (!related) {
          return null;
        }

        return (
          <div
            key={dependency.id}
            className="dependency-item"
          >
            <div className="dependency-name">
              {related.name}
            </div>

            <div className="dependency-meta">
              <span>
                Row {related.rowNumber}
              </span>

              <span>
                {dependency.dependencyType}
              </span>

              <span>
                {dependency.lagDays}d lag
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AccordionSection({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children?: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] =
    useState(defaultOpen);

  return (
    <section className="details-section">
      <button
        type="button"
        className="details-section-header"
        onClick={() =>
          setOpen((value) => !value)
        }
      >
        <span>{title}</span>

        <span
          className={`details-chevron ${
            open ? "open" : ""
          }`}
        >
          ›
        </span>
      </button>

      {open && (
        <div className="details-section-content">
          {children}
        </div>
      )}
    </section>
  );
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="detail-field">
      <div className="detail-field-label">
        {label}
      </div>

      <div className="detail-field-value">
        {value}
      </div>
    </div>
  );
}

export default function ActivityDetailsPanel({
  activity,
  onClose,
}: ActivityDetailsPanelProps) {
  const [tab, setTab] =
    useState<"details" | "references">(
      "details"
    );

  if (!activity) {
    return null;
  }

  const progress = Math.min(
    100,
    Math.max(
      0,
      Number(activity.percentComplete ?? 0)
    )
  );

  return (
    <aside className="activity-details-panel">

      {/* =================================================
          HEADER
          ================================================= */}

      <div className="details-panel-header">

        <div className="details-breadcrumb">
          Yula Globus Neo / Construction Schedule
        </div>

        <button
          type="button"
          className="details-close"
          onClick={onClose}
          aria-label="Close activity details"
          title="Close"
        >
          ×
        </button>

      </div>


      {/* =================================================
          TITLE
          ================================================= */}

      <div
        className="details-title"
        title={activity.name}
      >
        {activity.name}
      </div>


      {/* =================================================
          TABS
          ================================================= */}

      <div className="details-tabs">

        <button
          type="button"
          className={
            tab === "details"
              ? "details-tab active"
              : "details-tab"
          }
          onClick={() =>
            setTab("details")
          }
        >
          Details
        </button>

        <button
          type="button"
          className={
            tab === "references"
              ? "details-tab active"
              : "details-tab"
          }
          onClick={() =>
            setTab("references")
          }
        >
          References
        </button>

      </div>


      {/* =================================================
          DETAILS TAB
          ================================================= */}

      {tab === "details" ? (

        <div className="details-scroll">

          {/* =================================================
              SUMMARY
              ================================================= */}

          <div className="details-summary">

            <div>
              <span>
                Start
              </span>

              <strong>
                {formatDate(
                  activity.actualStart ??
                    activity.startDate
                )}
              </strong>
            </div>

            <div>
              <span>
                Finish
              </span>

              <strong>
                {formatDate(
                  activity.actualFinish ??
                    activity.finishDate
                )}
              </strong>
            </div>

            <div className="completion-block">

              <div className="completion-header">

                <span>
                  {progress}% Complete
                </span>

                <span>
                  {progress}%
                </span>

              </div>

              <div className="completion-track">

                <div
                  className="completion-fill"
                  style={{
                    width: `${progress}%`,
                  }}
                />

              </div>

            </div>

          </div>


          {/* =================================================
              GENERAL
              ================================================= */}

          <AccordionSection title="General">

            <DetailField
              label="Activity ID"
              value={
                activity.activityId ??
                "Unspecified"
              }
            />

            <DetailField
              label="Activity Type"
              value={
                activity.activityType
              }
            />

            <DetailField
              label="Row Number"
              value={
                activity.rowNumber
              }
            />

            <DetailField
              label="% Complete"
              value={`${progress}%`}
            />

            <DetailField
              label="Is Critical"
              value={
                activity.isCritical
                  ? "Yes"
                  : "No"
              }
            />

            <DetailField
              label="Duration"
              value={
                activity.durationDays !==
                null
                  ? `${activity.durationDays} days`
                  : "Unspecified"
              }
            />

            <DetailField
              label="Remaining Duration"
              value={
                activity.remainingDurationDays !==
                null
                  ? `${Math.round(
                      activity.remainingDurationDays
                    )} days`
                  : "Unspecified"
              }
            />

          </AccordionSection>


          {/* =================================================
              DEPENDENCIES
              ================================================= */}

          <AccordionSection title="Dependencies">

            <DetailField
              label="Predecessor"
              value={formatDependency(
                activity,
                "predecessor"
              )}
            />

            <DetailField
              label="Successor"
              value={formatDependency(
                activity,
                "successor"
              )}
            />

          </AccordionSection>


          {/* =================================================
              SCHEDULE
              ================================================= */}

          <AccordionSection title="Schedule">

            <DetailField
              label="Planned start"
              value={formatDate(
                activity.plannedStart
              )}
            />

            <DetailField
              label="Planned finish"
              value={formatDate(
                activity.plannedFinish
              )}
            />

            <DetailField
              label="Actual start"
              value={formatDate(
                activity.actualStart
              )}
            />

            <DetailField
              label="Actual finish"
              value={formatDate(
                activity.actualFinish
              )}
            />

            <DetailField
              label="Labor Resources"
              value={
                activity.resources.length >
                0 ? (
                  <div className="resource-list">

                    {activity.resources.map(
                      (resource) => (
                        <div
                          key={resource.id}
                          className="resource-item"
                        >
                          <div>
                            {resource.name}
                          </div>

                          {resource.resourceType && (
                            <div className="resource-type">
                              {
                                resource.resourceType
                              }
                            </div>
                          )}
                        </div>
                      )
                    )}

                  </div>
                ) : (
                  "Unspecified"
                )
              }
            />

          </AccordionSection>


          {/* =================================================
              VERSION HISTORY
              ================================================= */}

          <AccordionSection
            title="Version history"
            defaultOpen={false}
          >

            {activity.versions.length ===
            0 ? (

              <div className="empty-version-history">
                No version history
              </div>

            ) : (

              <div className="version-table">

                <div className="version-table-header">

                  <span>
                    Version
                  </span>

                  <span>
                    Start
                  </span>

                  <span>
                    Complete
                  </span>

                </div>

                {activity.versions.map(
                  (version) => (
                    <div
                      key={version.id}
                      className="version-row"
                    >

                      <span>
                        v
                        {version.version?.version ??
                          "?"}
                      </span>

                      <span>
                        {formatDate(
                          version.startDate
                        )}
                      </span>

                      <span>
                        {version.percentComplete ??
                          0}
                        %
                      </span>

                    </div>
                  )
                )}

              </div>

            )}

          </AccordionSection>


          {/* =================================================
              ADDITIONAL
              ================================================= */}

          <AccordionSection
            title="Additional"
            defaultOpen={false}
          >

            <DetailField
              label="Created"
              value={formatDate(
                activity.createdAt
              )}
            />

            <DetailField
              label="Updated"
              value={formatDate(
                activity.updatedAt
              )}
            />

          </AccordionSection>


          {/* =================================================
              COMMENTS
              ================================================= */}

          <AccordionSection
            title={`Comments${
              activity.comments.length > 0
                ? ` (${activity.comments.length})`
                : ""
            }`}
            defaultOpen={
              activity.comments.length > 0
            }
          >

            {activity.comments.length ===
            0 ? (

              <div className="empty-comments">
                No comments
              </div>

            ) : (

              <div className="comments-list">

                {activity.comments.map(
                  (comment) => (
                    <div
                      key={comment.id}
                      className="comment-item"
                    >

                      <div className="comment-item-header">

                        <div className="comment-avatar">
                          {(
                            comment.authorName ??
                            "?"
                          )
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>

                        <div>

                          <div className="comment-author">
                            {
                              comment.authorName ??
                              "Unknown"
                            }
                          </div>

                          <div className="comment-date">
                            {formatDate(
                              comment.createdAt
                            )}
                          </div>

                        </div>

                      </div>

                      <div className="comment-body">
                        {comment.body}
                      </div>

                    </div>
                  )
                )}

              </div>

            )}

          </AccordionSection>


          {/* =================================================
              NEW COMMENT
              ================================================= */}

          <div className="comment-section">

            <div className="comment-avatar">
              PG
            </div>

            <textarea
              className="comment-input"
              placeholder="Add a comment, use '@' to mention..."
            />

          </div>

        </div>

      ) : (

        /* =================================================
           REFERENCES TAB
           ================================================= */

        <div className="references-panel">

          {activity.references.length ===
          0 ? (

            <div className="empty-references">
              No references
            </div>

          ) : (

            <div className="reference-list">

              {activity.references.map(
                (reference) => (
                  <div
                    key={reference.id}
                    className="reference-item"
                  >

                    <div className="reference-type">
                      {reference.type}
                    </div>

                    <div className="reference-title">
                      {reference.title}
                    </div>

                    {reference.referenceId && (
                      <div className="reference-id">
                        {
                          reference.referenceId
                        }
                      </div>
                    )}

                    {reference.url && (
                      <a
                        href={reference.url}
                        target="_blank"
                        rel="noreferrer"
                        className="reference-link"
                      >
                        Open reference
                      </a>
                    )}

                  </div>
                )
              )}

            </div>

          )}

        </div>

      )}

    </aside>
  );
}