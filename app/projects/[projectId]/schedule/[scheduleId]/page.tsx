"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  SchedulerActivity,
} from "@/types/scheduler";

import {
  buildActivityTree,
  flattenVisibleActivities,
} from "@/lib/hierarchy";

import SchedulerHeader, {
  type SchedulerViewMode,
} from "@/components/scheduler/SchedulerHeader";

import SchedulerToolbar from "@/components/scheduler/SchedulerToolbar";

import ActivityGrid from "@/components/scheduler/ActivityGrid";

import GanttTimeline from "@/components/scheduler/GanttTimeline";

import ActivityDetailsPanel from "@/components/scheduler/ActivityDetailsPanel";

interface SchedulePageProps {
  params: Promise<{
    projectId: string;
    scheduleId: string;
  }>;
}

export default function SchedulePage({
  params,
}: SchedulePageProps) {

  /* =========================================================
     STATE
     ========================================================= */

  const [
    scheduleId,
    setScheduleId,
  ] =
    useState<string | null>(
      null
    );

  const [
    activities,
    setActivities,
  ] =
    useState<
      SchedulerActivity[]
    >([]);

  const [
    expandedIds,
    setExpandedIds,
  ] =
    useState<Set<string>>(
      new Set()
    );

  const [
    selectedId,
    setSelectedId,
  ] =
    useState<string | null>(
      null
    );

  const [
    detailsId,
    setDetailsId,
  ] =
    useState<string | null>(
      null
    );

  /* =========================================================
     SEARCH
     ========================================================= */

  const [
    searchTerm,
    setSearchTerm,
  ] =
    useState("");

  /* =========================================================
     VIEW MODE
     ========================================================= */

  const [
    viewMode,
    setViewMode,
  ] =
    useState<SchedulerViewMode>(
      "split"
    );

  /* =========================================================
     LOADING / ERROR
     ========================================================= */

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    error,
    setError,
  ] =
    useState<string | null>(
      null
    );

  /* =========================================================
     SCROLL REFERENCES
     ========================================================= */

  const activityScrollRef =
    useRef<
      HTMLDivElement | null
    >(null);

  const ganttScrollRef =
    useRef<
      HTMLDivElement | null
    >(null);

  const syncingScrollRef =
    useRef(false);

  /* =========================================================
     ROUTE PARAMETERS
     ========================================================= */

  useEffect(() => {

    let cancelled =
      false;

    async function loadParams() {

      try {

        const resolvedParams =
          await params;

        if (cancelled) {
          return;
        }

        setScheduleId(
          resolvedParams.scheduleId
        );

      } catch (err) {

        console.error(
          "Failed to resolve route parameters:",
          err
        );

        if (!cancelled) {

          setError(
            "Unable to determine schedule."
          );

        }

      }

    }

    loadParams();

    return () => {
      cancelled = true;
    };

  }, [
    params,
  ]);

  /* =========================================================
     VERTICAL SCROLL SYNC
     ========================================================= */

  function syncVerticalScroll(
    source:
      | "activity"
      | "gantt"
  ) {

    if (
      syncingScrollRef.current
    ) {
      return;
    }

    const activityScroll =
      activityScrollRef.current;

    const ganttScroll =
      ganttScrollRef.current;

    if (
      !activityScroll ||
      !ganttScroll
    ) {
      return;
    }

    syncingScrollRef.current =
      true;

    if (
      source ===
      "activity"
    ) {

      ganttScroll.scrollTop =
        activityScroll.scrollTop;

    } else {

      activityScroll.scrollTop =
        ganttScroll.scrollTop;

    }

    requestAnimationFrame(
      () => {
        syncingScrollRef.current =
          false;
      }
    );
  }

  /* =========================================================
     LOAD ACTIVITIES
     ========================================================= */

  useEffect(() => {

    if (!scheduleId) {
      return;
    }

    let cancelled =
      false;

    async function loadActivities() {

      try {

        setLoading(
          true
        );

        setError(
          null
        );

        const response =
          await fetch(
            `/api/schedules/${scheduleId}/activities`,
            {
              method:
                "GET",

              cache:
                "no-store",
            }
          );

        if (!response.ok) {

          throw new Error(
            `Failed to load activities: ${response.status}`
          );

        }

        const data =
          (await response.json()) as SchedulerActivity[];

        if (cancelled) {
          return;
        }

        setActivities(
          data
        );

        setSelectedId(
          null
        );

        setDetailsId(
          null
        );

        setSearchTerm(
          ""
        );

      } catch (err) {

        console.error(
          "Failed to load activities:",
          err
        );

        if (!cancelled) {

          setError(
            err instanceof Error
              ? err.message
              : "Unable to load activities."
          );

        }

      } finally {

        if (!cancelled) {

          setLoading(
            false
          );

        }

      }

    }

    loadActivities();

    return () => {
      cancelled = true;
    };

  }, [
    scheduleId,
  ]);

  /* =========================================================
     BUILD HIERARCHY
     ========================================================= */

  const activityTree =
    useMemo(
      () => {

        return buildActivityTree(
          activities
        );

      },
      [
        activities,
      ]
    );

  /* =========================================================
     AUTO EXPAND HIERARCHY
     ========================================================= */

  useEffect(() => {

    if (
      activityTree.length ===
      0
    ) {
      return;
    }

    const ids =
      new Set<string>();

    function collectExpandableActivities(
      nodes:
        SchedulerActivity[]
    ) {

      for (
        const activity of
        nodes
      ) {

        if (
          activity.children &&
          activity.children.length >
            0
        ) {

          ids.add(
            activity.id
          );

          collectExpandableActivities(
            activity.children
          );

        }

      }

    }

    collectExpandableActivities(
      activityTree
    );

    setExpandedIds(
      ids
    );

  }, [
    activityTree,
  ]);

  /* =========================================================
     VISIBLE ACTIVITIES
     ========================================================= */

  const visibleActivities =
    useMemo(
      () => {

        return flattenVisibleActivities(
          activityTree,
          expandedIds
        );

      },
      [
        activityTree,
        expandedIds,
      ]
    );

  /* =========================================================
     SEARCH
     ========================================================= */

  const filteredActivities =
    useMemo(
      () => {

        const query =
          searchTerm
            .trim()
            .toLowerCase();

        if (!query) {
          return visibleActivities;
        }

        const matchingIds =
          new Set<string>();

        const ancestorIds =
          new Set<string>();

        const ancestorStack:
          string[] = [];

        for (
          const activity of
          visibleActivities
        ) {

          while (
            ancestorStack.length >
            activity.depth
          ) {

            ancestorStack.pop();

          }

          const name =
            String(
              activity.name ??
                ""
            ).toLowerCase();

          const activityId =
            String(
              activity.activityId ??
                activity.id ??
                ""
            ).toLowerCase();

          const startDate =
            String(
              activity.startDate ??
                ""
            ).toLowerCase();

          const finishDate =
            String(
              activity.finishDate ??
                ""
            ).toLowerCase();

          const matches =
            name.includes(
              query
            ) ||
            activityId.includes(
              query
            ) ||
            startDate.includes(
              query
            ) ||
            finishDate.includes(
              query
            );

          if (matches) {

            matchingIds.add(
              activity.id
            );

            for (
              const ancestorId of
              ancestorStack
            ) {

              ancestorIds.add(
                ancestorId
              );

            }

          }

          ancestorStack[
            activity.depth
          ] =
            activity.id;

          ancestorStack.length =
            activity.depth + 1;

        }

        const idsToKeep =
          new Set<string>([
            ...matchingIds,
            ...ancestorIds,
          ]);

        return visibleActivities.filter(
          (
            activity
          ) =>
            idsToKeep.has(
              activity.id
            )
        );

      },
      [
        visibleActivities,
        searchTerm,
      ]
    );

  /* =========================================================
     EXPAND / COLLAPSE
     ========================================================= */

  function toggleExpanded(
    id: string
  ) {

    setExpandedIds(
      (
        current
      ) => {

        const next =
          new Set(
            current
          );

        if (
          next.has(id)
        ) {

          next.delete(
            id
          );

        } else {

          next.add(
            id
          );

        }

        return next;

      }
    );

  }

  function expandAllActivities() {

    const ids =
      new Set<string>();

    function collectExpandableActivities(
      nodes:
        SchedulerActivity[]
    ) {

      for (
        const activity of
        nodes
      ) {

        if (
          activity.children &&
          activity.children.length >
            0
        ) {

          ids.add(
            activity.id
          );

          collectExpandableActivities(
            activity.children
          );

        }

      }

    }

    collectExpandableActivities(
      activityTree
    );

    setExpandedIds(
      ids
    );

  }

  function collapseAllActivities() {

    setExpandedIds(
      new Set()
    );

  }

  /* =========================================================
     ACTIVITY SELECTION
     ========================================================= */

  function handleSelectActivity(
    id: string
  ) {

    setSelectedId(
      id
    );

  }

  /* =========================================================
     OPEN DETAILS
     ========================================================= */

  function handleViewDetails(
    id: string
  ) {

    setSelectedId(
      id
    );

    setDetailsId(
      id
    );

  }

  /* =========================================================
     CLOSE DETAILS
     ========================================================= */

  function handleCloseDetails() {

    setDetailsId(
      null
    );

  }

  /* =========================================================
     VIEW MODE
     ========================================================= */

  const showActivityGrid =
    viewMode !==
    "gantt";

  const showGantt =
    viewMode !==
    "list";

  const schedulerGridColumns =
    viewMode ===
    "split"

      ? "510px minmax(0, 1fr)"

      : "minmax(0, 1fr)";

  /* =========================================================
     LOADING
     ========================================================= */

  if (
    loading ||
    !scheduleId
  ) {

    return (
      <main
        className="scheduler-loading"
      >
        Loading schedule...
      </main>
    );

  }

  /* =========================================================
     ERROR
     ========================================================= */

  if (error) {

    return (
      <main
        className="scheduler-error"
      >

        <h1>
          Unable to load schedule
        </h1>

        <p>
          {error}
        </p>

      </main>
    );

  }

  /* =========================================================
     DETAILS ACTIVITY
     ========================================================= */

  const detailsActivity =
    detailsId
      ? activities.find(
          (
            activity
          ) =>
            activity.id ===
            detailsId
        ) ?? null
      : null;

  /* =========================================================
     MAIN SCHEDULER
     ========================================================= */

  return (
    <main
      className="scheduler-app"
    >

      {/* ===================================================
          HEADER
          =================================================== */}

      <SchedulerHeader />

      {/* ===================================================
          SCHEDULER BODY
          =================================================== */}

      <section
        className="scheduler-body"
      >

        {/* =================================================
            SCHEDULER TOOLBAR
            This is now attached to the scheduler itself.
            ================================================= */}

        <SchedulerToolbar

          viewMode={
            viewMode
          }

          onViewModeChange={
            setViewMode
          }

          searchValue={
            searchTerm
          }

          onSearchChange={
            setSearchTerm
          }

          onExpandAll={
            expandAllActivities
          }

          onCollapseAll={
            collapseAllActivities
          }

        />

        {/* =================================================
            ACTIVITY + GANTT
            ================================================= */}

<div
  className="scheduler-content-row"
>

  <div
    className="scheduler-main"
    style={{
      gridTemplateColumns:
        schedulerGridColumns,

      width:
        "100%",
    }}
  >

    {/* ACTIVITY GRID */}

    {showActivityGrid && (
      <ActivityGrid
        activities={
          filteredActivities
        }

        expandedIds={
          expandedIds
        }

        selectedId={
          selectedId
        }

        onToggleExpanded={
          toggleExpanded
        }

        onSelectActivity={
          handleSelectActivity
        }

        onViewDetails={
          handleViewDetails
        }

        scrollRef={
          activityScrollRef
        }

        onScroll={() =>
          syncVerticalScroll(
            "activity"
          )
        }
      />
    )}

    {/* GANTT */}

    {showGantt && (
      <GanttTimeline
        activities={
          filteredActivities
        }

        timelineActivities={visibleActivities}

        selectedId={
          selectedId
        }

        onSelectActivity={
          handleSelectActivity
        }

        onViewDetails={
          handleViewDetails
        }

        scrollRef={
          ganttScrollRef
        }

        onVerticalScroll={() =>
          syncVerticalScroll(
            "gantt"
          )
        }
      />
    )}

  </div>

  {/* DETAILS PANEL */}

  {detailsId &&
    detailsActivity && (
      <ActivityDetailsPanel
        activity={
          detailsActivity
        }

        onClose={
          handleCloseDetails
        }
      />
    )}

</div>

        

      </section>

    </main>
  );
}