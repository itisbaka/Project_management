
import {
  addMonths,
  differenceInCalendarDays,
  eachMonthOfInterval,
  endOfMonth,
  startOfMonth,
} from "date-fns";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { VisibleActivity } from "@/types/scheduler";

const DAY_WIDTH = 2.5;
const ROW_HEIGHT = 42;
const ACTIVITY_HEADER_HEIGHT = 40;
const BAR_HEIGHT = 16;
const MILESTONE_SIZE = 14;

const RESIZER_MIN_WIDTH = 320;
const RESIZER_MAX_WIDTH = 760;
const RESIZER_DEFAULT_WIDTH = 510;

interface GanttTimelineProps {
  activities: VisibleActivity[];
  timelineActivities?: VisibleActivity[];
  selectedId: string | null;
  onSelectActivity: (id: string) => void;
  onViewDetails?: (id: string) => void;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onVerticalScroll: () => void;
}

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function localCalendarDate(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDate(value: string | null): string {
  const date = parseDate(value);
  if (!date) return "Not set";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatMonth(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function getBarColors(activityType: string) {
  if (activityType === "SUMMARY") {
    return {
      background: "var(--gantt-summary-bg)",
      border: "1px solid var(--gantt-summary-border)",
      progress: "var(--gantt-summary-progress)",
      shadow: "var(--gantt-bar-shadow)",
    };
  }

  if (activityType === "MILESTONE") {
    return {
      background: "var(--gantt-milestone-bg)",
      border: "1px solid var(--gantt-milestone-border)",
      progress: "transparent",
      shadow: "var(--gantt-bar-shadow)",
    };
  }

  return {
    background: "var(--gantt-task-bg)",
    border: "1px solid var(--gantt-task-border)",
    progress: "var(--gantt-task-progress)",
    shadow: "var(--gantt-bar-shadow)",
  };
}

function getLaborResources(activity: VisibleActivity): string {
  const raw = activity as VisibleActivity & {
    laborResources?: unknown;
    laborResource?: unknown;
    resources?: unknown;
  };

  const value = raw.laborResources ?? raw.laborResource ?? raw.resources;

  if (Array.isArray(value)) {
    if (value.length === 0) return "Unspecified";

    return value
      .map((item) =>
        typeof item === "string"
          ? item
          : String((item as { name?: unknown })?.name ?? item)
      )
      .join(", ");
  }

  if (typeof value === "string" && value.trim()) return value;

  return "Unspecified";
}

interface GanttBarRowProps {
  activity: VisibleActivity;
  index: number;
  selected: boolean;
  timelineStart: Date;
  timelineWidth: number;
  onSelectActivity: (id: string) => void;
  onViewDetails?: (id: string) => void;
  onHoverStart: (activity: VisibleActivity, event: React.MouseEvent) => void;
  onHoverMove: (event: React.MouseEvent) => void;
  onHoverEnd: () => void;
  dateToX: (value: string | null) => number;
  getBarWidth: (start: string | null, finish: string | null) => number;
}

const GanttBarRow = memo(function GanttBarRow({
  activity,
  index,
  selected,
  timelineWidth,
  onSelectActivity,
  onViewDetails,
  onHoverStart,
  onHoverMove,
  onHoverEnd,
  dateToX,
  getBarWidth,
}: GanttBarRowProps) {
  const left = dateToX(activity.startDate);
  const width = getBarWidth(activity.startDate, activity.finishDate);
  const progress = Math.min(
    100,
    Math.max(0, Number(activity.percentComplete ?? 0))
  );

  const isSummary = activity.activityType === "SUMMARY";
  const isMilestone = activity.activityType === "MILESTONE";
  const colors = getBarColors(activity.activityType);
  const rowTop = index * ROW_HEIGHT;

  const rowClassName = [
    "gantt-row",
    selected ? "gantt-row-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={rowClassName}
      style={{
        position: "absolute",
        left: 0,
        top: rowTop,
        width: timelineWidth,
        height: ROW_HEIGHT,
        minHeight: ROW_HEIGHT,
        boxSizing: "border-box",
        border: 0,
        background: selected ? "rgba(77,141,255,0.075)" : "transparent",
        cursor: "pointer",
        overflow: "visible",
        contain: "layout style",
      }}
      onClick={() => onSelectActivity(activity.id)}
    >
      {!isMilestone && activity.name && (
        <div
          title={activity.name}
          style={{
            position: "absolute",
            left: Math.max(0, left),
            top: 0,
            width: Math.max(width, 180),
            maxWidth: 420,
            height: 13,
            display: "flex",
            alignItems: "center",
            padding: "0 2px",
            boxSizing: "border-box",
            color: "var(--gantt-label)",
            fontSize: 9,
            fontWeight: isSummary ? 700 : 600,
            lineHeight: "13px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            pointerEvents: "none",
            zIndex: 12,
            textShadow: "var(--gantt-label-shadow)",
          }}
        >
          {activity.name}
        </div>
      )}

      {activity.startDate &&
        activity.finishDate &&
        width > 0 &&
        (isMilestone ? (
          <div
            className="gantt-bar-milestone"
            title={activity.name}
            style={{
              position: "absolute",
              left: left - MILESTONE_SIZE / 2,
              top: (ROW_HEIGHT - MILESTONE_SIZE) / 2,
              width: MILESTONE_SIZE,
              height: MILESTONE_SIZE,
              background: colors.background,
              border: colors.border,
              boxShadow: colors.shadow,
              transform: "rotate(45deg)",
              borderRadius: 3,
              zIndex: 10,
              cursor: "pointer",
            }}
            onMouseEnter={(event) => onHoverStart(activity, event)}
            onMouseMove={onHoverMove}
            onMouseLeave={onHoverEnd}
            onClick={(event) => {
              event.stopPropagation();
              onSelectActivity(activity.id);
              onViewDetails?.(activity.id);
            }}
          />
        ) : (
          <div
            className={[
              "gantt-bar",
              isSummary ? "gantt-bar-summary" : "gantt-bar-task",
              selected ? "gantt-bar-selected" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            title={`${activity.name} • ${progress}% complete`}
            style={{
              position: "absolute",
              left: Math.max(0, left),
              top: 14,
              width: Math.max(4, width),
              height: BAR_HEIGHT,
              boxSizing: "border-box",
              borderRadius: 5,
              background: colors.background,
              border: colors.border,
              boxShadow: colors.shadow,
              overflow: "hidden",
              cursor: "pointer",
              zIndex: 5,
            }}
            onMouseEnter={(event) => onHoverStart(activity, event)}
            onMouseMove={onHoverMove}
            onMouseLeave={onHoverEnd}
            onClick={(event) => {
              event.stopPropagation();
              onSelectActivity(activity.id);
              onViewDetails?.(activity.id);
            }}
          >
            <div
              className="gantt-progress"
              style={{
                position: "absolute",
                inset: "0 auto 0 0",
                width: `${progress}%`,
                background: colors.progress,
                borderRadius: "inherit",
                pointerEvents: "none",
                zIndex: 6,
              }}
            />

            <div
              style={{
                position: "absolute",
                inset: "0 0 auto 0",
                height: "45%",
                background:
                  "linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0))",
                pointerEvents: "none",
                zIndex: 2,
              }}
            />
          </div>
        ))}
    </div>
  );
});

export default function GanttTimeline({
  activities,
  timelineActivities = [],
  selectedId,
  onSelectActivity,
  onViewDetails,
  scrollRef,
  onVerticalScroll,
}: GanttTimelineProps) {
  const [hoveredActivity, setHoveredActivity] =
    useState<VisibleActivity | null>(null);

  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const monthTrackRef = useRef<HTMLDivElement | null>(null);
  const resizeFrameRef = useRef<number | null>(null);
  const scrollFrameRef = useRef<number | null>(null);

  const [tooltipVisible, setTooltipVisible] = useState(false);

  const { timelineStart, timelineEnd, months, timelineWidth } = useMemo(() => {
    const dates: Date[] = [];

    for (const activity of timelineActivities) {
      const start = parseDate(activity.startDate);
      const finish = parseDate(activity.finishDate);

      if (start) dates.push(start);
      if (finish) dates.push(finish);
    }

    const earliestDate =
      dates.length > 0
        ? new Date(Math.min(...dates.map((date) => date.getTime())))
        : new Date("2025-08-01");

    const latestDate =
      dates.length > 0
        ? new Date(Math.max(...dates.map((date) => date.getTime())))
        : new Date("2029-09-01");

    const start = startOfMonth(addMonths(earliestDate, -1));
    const end = endOfMonth(addMonths(latestDate, 1));
    const monthList = eachMonthOfInterval({ start, end });

    const totalDays = differenceInCalendarDays(end, start) + 1;
    const width = Math.max(totalDays * DAY_WIDTH, 1000);

    return {
      timelineStart: start,
      timelineEnd: end,
      months: monthList,
      timelineWidth: width,
    };
  }, [timelineActivities]);

  const dateToX = useCallback(
    (value: string | null) => {
      const date = parseDate(value);
      if (!date) return 0;

      return (
        differenceInCalendarDays(
          localCalendarDate(date),
          localCalendarDate(timelineStart)
        ) * DAY_WIDTH
      );
    },
    [timelineStart]
  );

  const dateObjectToX = useCallback(
    (date: Date) =>
      differenceInCalendarDays(
        localCalendarDate(date),
        localCalendarDate(timelineStart)
      ) * DAY_WIDTH,
    [timelineStart]
  );

  const getBarWidth = useCallback(
    (start: string | null, finish: string | null) => {
      const startDate = parseDate(start);
      const finishDate = parseDate(finish);

      if (!startDate || !finishDate) return 0;

      const duration =
        differenceInCalendarDays(
          localCalendarDate(finishDate),
          localCalendarDate(startDate)
        ) + 1;

      return Math.max(DAY_WIDTH, duration * DAY_WIDTH);
    },
    []
  );

  const getMonthWidth = useCallback((month: Date) => {
    const monthStart = startOfMonth(month);
    const monthEnd = endOfMonth(month);

    return (
      (differenceInCalendarDays(monthEnd, monthStart) + 1) * DAY_WIDTH
    );
  }, []);

  const monthWidths = useMemo(
    () => months.map((month) => getMonthWidth(month)),
    [months, getMonthWidth]
  );

  const today = useMemo(() => localCalendarDate(new Date()), []);
  const todayX = dateObjectToX(today);
  const todayVisible =
    today.getTime() >= timelineStart.getTime() &&
    today.getTime() <= timelineEnd.getTime();

  const previousSelectedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedId || previousSelectedRef.current === selectedId) return;

    previousSelectedRef.current = selectedId;

    const selected = activities.find((activity) => activity.id === selectedId);
    if (!selected?.startDate) return;

    const container = scrollRef.current;
    if (!container) return;

    const startX = dateToX(selected.startDate);
    const target = Math.max(
      0,
      startX - Math.max(60, container.clientWidth * 0.18)
    );

    const maxScroll = Math.max(
      0,
      container.scrollWidth - container.clientWidth
    );

    container.scrollTo({
      left: Math.min(target, maxScroll),
      behavior: "smooth",
    });
  }, [selectedId, activities, scrollRef, dateToX]);

  const setActivityPanelWidth = useCallback((width: number) => {
    const schedulerMain = document.querySelector(
      ".scheduler-main"
    ) as HTMLElement | null;

    if (!schedulerMain) return;

    const clampedWidth = Math.min(
      RESIZER_MAX_WIDTH,
      Math.max(RESIZER_MIN_WIDTH, width)
    );

    schedulerMain.style.gridTemplateColumns =
      `${clampedWidth}px minmax(0, 1fr)`;
  }, []);

  const handleSplitterMouseDown = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();

      const schedulerMain = document.querySelector(
        ".scheduler-main"
      ) as HTMLElement | null;

      if (!schedulerMain) return;

      const activityGrid = schedulerMain.querySelector(
        ".activity-grid"
      ) as HTMLElement | null;

      if (!activityGrid) return;

      const startX = event.clientX;
      const startWidth = activityGrid.getBoundingClientRect().width;

      const previousUserSelect = document.body.style.userSelect;
      const previousCursor = document.body.style.cursor;

      let latestWidth = startWidth;
      let framePending = false;

      document.body.style.userSelect = "none";
      document.body.style.cursor = "col-resize";

      const applyResize = () => {
        framePending = false;
        setActivityPanelWidth(latestWidth);
      };

      const handleMouseMove = (moveEvent: MouseEvent) => {
        latestWidth = startWidth + moveEvent.clientX - startX;

        if (!framePending) {
          framePending = true;
          resizeFrameRef.current = requestAnimationFrame(applyResize);
        }
      };

      const handleMouseUp = () => {
        if (resizeFrameRef.current !== null) {
          cancelAnimationFrame(resizeFrameRef.current);
          resizeFrameRef.current = null;
        }

        setActivityPanelWidth(latestWidth);

        document.body.style.userSelect = previousUserSelect;
        document.body.style.cursor = previousCursor;

        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [setActivityPanelWidth]
  );

  const handleSplitterDoubleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setActivityPanelWidth(RESIZER_DEFAULT_WIDTH);
    },
    [setActivityPanelWidth]
  );

  const handleGanttScroll = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;

    if (scrollFrameRef.current === null) {
      scrollFrameRef.current = requestAnimationFrame(() => {
        scrollFrameRef.current = null;

        const currentScroll = scrollRef.current?.scrollLeft ?? 0;

        if (monthTrackRef.current) {
          monthTrackRef.current.style.transform =
            `translate3d(${-currentScroll}px, 0, 0)`;
        }

        onVerticalScroll();
      });
    }
  }, [scrollRef, onVerticalScroll]);

  useEffect(() => {
    return () => {
      if (resizeFrameRef.current !== null) {
        cancelAnimationFrame(resizeFrameRef.current);
      }

      if (scrollFrameRef.current !== null) {
        cancelAnimationFrame(scrollFrameRef.current);
      }
    };
  }, []);

  const updateTooltipPosition = useCallback((event: React.MouseEvent) => {
    const tooltip = tooltipRef.current;
    if (!tooltip) return;

    const width = tooltip.offsetWidth || 360;
    const height = tooltip.offsetHeight || 170;

    const x = Math.min(event.clientX + 14, window.innerWidth - width - 12);
    const y = Math.min(event.clientY + 14, window.innerHeight - height - 12);

    tooltip.style.transform = `translate3d(${Math.max(8, x)}px, ${Math.max(
      8,
      y
    )}px, 0)`;
  }, []);

  const handleBarMouseEnter = useCallback(
    (activity: VisibleActivity, event: React.MouseEvent) => {
      setHoveredActivity(activity);
      setTooltipVisible(true);

      requestAnimationFrame(() => updateTooltipPosition(event));
    },
    [updateTooltipPosition]
  );

  const handleBarMouseMove = useCallback(
    (event: React.MouseEvent) => {
      updateTooltipPosition(event);
    },
    [updateTooltipPosition]
  );

  const handleBarMouseLeave = useCallback(() => {
    setTooltipVisible(false);
    setHoveredActivity(null);
  }, []);

  const handleBarClick = useCallback(
    (activity: VisibleActivity, event: React.MouseEvent) => {
      event.stopPropagation();
      onSelectActivity(activity.id);
      onViewDetails?.(activity.id);
    },
    [onSelectActivity, onViewDetails]
  );

  return (
    <div
      className="gantt-container"
      style={{
        position: "relative",
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
      }}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize activity grid and Gantt timeline"
        title="Drag to resize activity grid"
        onMouseDown={handleSplitterMouseDown}
        onDoubleClick={handleSplitterDoubleClick}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 10,
          transform: "translateX(-5px)",
          zIndex: 10000,
          cursor: "col-resize",
          background: "transparent",
          border: 0,
          padding: 0,
          margin: 0,
          boxSizing: "border-box",
        }}
        onMouseEnter={(event) => {
          event.currentTarget.style.background =
            "rgba(91,141,214,0.18)";
        }}
        onMouseLeave={(event) => {
          event.currentTarget.style.background = "transparent";
        }}
      />

      <div
        className="gantt-month-header"
        style={{
          position: "relative",
          flex: `0 0 ${ACTIVITY_HEADER_HEIGHT}px`,
          height: ACTIVITY_HEADER_HEIGHT,
          minHeight: ACTIVITY_HEADER_HEIGHT,
          overflow: "hidden",
          background: "var(--bg-surface-2)",
          borderBottom: "1px solid var(--border)",
          zIndex: 30,
        }}
      >
        <div
          ref={monthTrackRef}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: timelineWidth,
            minWidth: timelineWidth,
            height: ACTIVITY_HEADER_HEIGHT,
            display: "flex",
            background: "var(--bg-surface-2)",
            willChange: "transform",
          }}
        >
          {months.map((month, index) => {
            const width = monthWidths[index];

            return (
              <div
                key={month.toISOString()}
                className="timeline-month"
                style={{
                  flex: `0 0 ${width}px`,
                  width,
                  minWidth: width,
                  height: ACTIVITY_HEADER_HEIGHT,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxSizing: "border-box",
                  borderRight: "1px solid var(--timeline-grid-strong)",
                  color: "var(--text-secondary)",
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.01em",
                  userSelect: "none",
                }}
              >
                {formatMonth(month)}
              </div>
            );
          })}
        </div>
      </div>

      <div
        ref={scrollRef}
        className="gantt-scroll"
        onScroll={handleGanttScroll}
        style={{
          position: "relative",
          width: "100%",
          height: "calc(100% - 40px)",
          minWidth: 0,
          minHeight: 0,
          overflowX: "auto",
          overflowY: "auto",
          background: "var(--timeline-bg)",
          boxSizing: "border-box",
          scrollbarGutter: "stable",
          contain: "strict",
        }}
      >
        <div
          style={{
            position: "relative",
            width: timelineWidth,
            minWidth: timelineWidth,
            height: Math.max(activities.length * ROW_HEIGHT, 1),
            minHeight: Math.max(activities.length * ROW_HEIGHT, 1),
            backgroundColor: "var(--timeline-bg)",
            backgroundImage: "none",
            contain: "layout style paint",
          }}
        >
          {months.map((month) => {
            const monthX = dateObjectToX(month);

            return (
              <div
                key={`month-line-${month.toISOString()}`}
                className="gantt-month-grid-line"
                style={{
                  position: "absolute",
                  left: monthX,
                  top: 0,
                  bottom: 0,
                  width: 1,
                  background: "var(--timeline-grid-strong)",
                  pointerEvents: "none",
                  zIndex: 0,
                }}
              />
            );
          })}

          {todayVisible && (
            <div
              className="gantt-today-line"
              style={{
                position: "absolute",
                left: todayX,
                top: 0,
                bottom: 0,
                zIndex: 1,
                pointerEvents: "none",
              }}
            >
              <div className="gantt-today-label">Today</div>
            </div>
          )}

          {activities.map((activity, index) => (
            <GanttBarRow
              key={activity.id}
              activity={activity}
              index={index}
              selected={selectedId === activity.id}
              timelineStart={timelineStart}
              timelineWidth={timelineWidth}
              onSelectActivity={onSelectActivity}
              onViewDetails={onViewDetails}
              onHoverStart={handleBarMouseEnter}
              onHoverMove={handleBarMouseMove}
              onHoverEnd={handleBarMouseLeave}
              dateToX={dateToX}
              getBarWidth={getBarWidth}
            />
          ))}
        </div>
      </div>

      {hoveredActivity && (
        <div
          ref={tooltipRef}
          className="gantt-activity-tooltip"
          style={{
            position: "fixed",
            left: 0,
            top: 0,
            zIndex: 999999,
            pointerEvents: "none",
            visibility: tooltipVisible ? "visible" : "hidden",
            willChange: "transform",
            transform: "translate3d(-10000px, -10000px, 0)",
          }}
        >
          <div className="gantt-tooltip-title">
            {hoveredActivity.name}
          </div>

          <div className="gantt-tooltip-grid">
            <div>
              <span>Start Date</span>
              <strong>{formatDate(hoveredActivity.startDate)}</strong>
            </div>

            <div>
              <span>Finish Date</span>
              <strong>{formatDate(hoveredActivity.finishDate)}</strong>
            </div>

            <div>
              <span>% Complete</span>
              <strong>
                {Math.round(
                  Number(hoveredActivity.percentComplete ?? 0)
                )}
                %
              </strong>
            </div>
          </div>

          <div className="gantt-tooltip-resource">
            <span>Labor Resources</span>
            <strong>{getLaborResources(hoveredActivity)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
