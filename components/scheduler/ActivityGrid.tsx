"use client";

import { memo, useMemo, useTransition } from "react";
import type { VisibleActivity } from "@/types/scheduler";

interface ActivityGridProps {
  activities: VisibleActivity[];
  expandedIds: Set<string>;
  selectedId: string | null;
  onToggleExpanded: (id: string) => void;
  onSelectActivity: (id: string) => void;
  onViewDetails: (id: string) => void;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onScroll: () => void;
}

const ROW_HEIGHT = 42;
const GRID_COLUMNS = "42px minmax(0, 1fr) 92px 92px 76px";

function formatDate(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function ExpandIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className="expand-icon"
    >
      <path
        d={expanded ? "M3.25 5.25L7 9L10.75 5.25" : "M5.25 3.25L9 7L5.25 10.75"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface ActivityRowProps {
  activity: VisibleActivity;
  index: number;
  expanded: boolean;
  selected: boolean;
  onToggleExpanded: (id: string) => void;
  onSelectActivity: (id: string) => void;
  onViewDetails: (id: string) => void;
}

const ActivityRow = memo(function ActivityRow({
  activity,
  index,
  expanded,
  selected,
  onToggleExpanded,
  onSelectActivity,
  onViewDetails,
}: ActivityRowProps) {
  const [, startTransition] = useTransition();

  const hasChildren = !!activity.children?.length;
  const isSummary = activity.activityType === "SUMMARY";
  const isMilestone = activity.activityType === "MILESTONE";

  const progress = Math.min(
    100,
    Math.max(0, Number(activity.percentComplete ?? 0))
  );

  const displayNumber = index + 1;

  const rowClassName = [
    "activity-row",
    isSummary ? "activity-row-summary" : "",
    isMilestone ? "activity-row-milestone" : "",
    selected ? "activity-row-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const statusClassName = [
    "activity-status-dot",
    isSummary ? "activity-status-summary" : "",
    isMilestone ? "activity-status-milestone" : "",
    !isSummary && !isMilestone && progress >= 100
      ? "activity-status-complete"
      : "",
    !isSummary && !isMilestone && progress < 100
      ? "activity-status-pending"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      key={activity.id}
      className={rowClassName}
      onClick={() => onSelectActivity(activity.id)}
      style={{
        height: ROW_HEIGHT,
        minHeight: ROW_HEIGHT,
        maxHeight: ROW_HEIGHT,
        display: "grid",
        gridTemplateColumns: GRID_COLUMNS,
        alignItems: "center",
        boxSizing: "border-box",
        flexShrink: 0,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        className="activity-col-number"
        style={{
          paddingLeft: 8,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {displayNumber}
      </div>

      <div
        className="activity-col-name"
        style={{
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          gap: 6,
          paddingLeft: 8 + activity.depth * 18,
          paddingRight: 6,
          overflow: "hidden",
        }}
      >
        {hasChildren ? (
          <button
            type="button"
            className={[
              "expand-button",
              expanded ? "expand-button-expanded" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-label={expanded ? "Collapse activity" : "Expand activity"}
            aria-expanded={expanded}
            onClick={(event) => {
              event.stopPropagation();

              startTransition(() => {
                onToggleExpanded(activity.id);
              });
            }}
          >
            <ExpandIcon expanded={expanded} />
          </button>
        ) : (
          <span className="expand-placeholder" aria-hidden="true" />
        )}

        <span className={statusClassName} />

        <span
          className="activity-name-text"
          title={activity.name}
          style={{
            minWidth: 0,
            flex: "1 1 auto",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {activity.name}
        </span>

        <button
          type="button"
          className="activity-view-button"
          onClick={(event) => {
            event.stopPropagation();
            onViewDetails(activity.id);
          }}
        >
          View
        </button>
      </div>

      <div
        className="activity-col-start"
        title={formatDate(activity.startDate)}
      >
        {formatDate(activity.startDate)}
      </div>

      <div
        className="activity-col-finish"
        title={formatDate(activity.finishDate)}
      >
        {formatDate(activity.finishDate)}
      </div>

      <div
        className="activity-col-progress"
        style={{
          textAlign: "right",
          paddingRight: 12,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {progress}%
      </div>
    </div>
  );
});

export default function ActivityGrid({
  activities,
  expandedIds,
  selectedId,
  onToggleExpanded,
  onSelectActivity,
  onViewDetails,
  scrollRef,
  onScroll,
}: ActivityGridProps) {
  const rowData = useMemo(
    () =>
      activities.map((activity, index) => ({
        activity,
        index,
        expanded: expandedIds.has(activity.id),
        selected: selectedId === activity.id,
      })),
    [activities, expandedIds, selectedId]
  );

  return (
    <div
      className="activity-grid"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
        flex: "1 1 auto",
        position: "relative",
        contain: "layout paint",
      }}
    >
      <div
        className="activity-grid-header"
        style={{
          height: 40,
          minHeight: 40,
          flex: "0 0 40px",
          display: "grid",
          gridTemplateColumns: GRID_COLUMNS,
          alignItems: "center",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        <div className="activity-col-number" style={{ paddingLeft: 8 }}>
          #
        </div>
        <div className="activity-col-name">Activity</div>
        <div className="activity-col-start">Start</div>
        <div className="activity-col-finish">Finish</div>
        <div
          className="activity-col-progress"
          style={{ textAlign: "right", paddingRight: 12 }}
        >
          % Complete
        </div>
      </div>

      <div
        ref={scrollRef}
        className="activity-grid-body"
        onScroll={onScroll}
        style={{
          flex: "1 1 0",
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          scrollbarGutter: "stable",
          contain: "strict",
        }}
      >
        {rowData.map(({ activity, index, expanded, selected }) => (
          <ActivityRow
            key={activity.id}
            activity={activity}
            index={index}
            expanded={expanded}
            selected={selected}
            onToggleExpanded={onToggleExpanded}
            onSelectActivity={onSelectActivity}
            onViewDetails={onViewDetails}
          />
        ))}

        {activities.length === 0 && (
          <div className="activity-empty-state">No activities found</div>
        )}
      </div>

      <button type="button" className="add-activity-button">
        <span>+</span>
        Add Activity
      </button>
    </div>
  );
}
