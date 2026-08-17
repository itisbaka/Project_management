"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  createPortal,
} from "react-dom";

import type {
  SchedulerViewMode,
} from "./SchedulerHeader";

interface SchedulerToolbarProps {
  viewMode: SchedulerViewMode;

  onViewModeChange: (
    mode: SchedulerViewMode
  ) => void;

  searchValue: string;

  onSearchChange: (
    value: string
  ) => void;

  onExpandAll: () => void;

  onCollapseAll: () => void;
}

interface MenuPosition {
  top: number;
  right: number;
}

export default function SchedulerToolbar({
  viewMode,
  onViewModeChange,
  searchValue,
  onSearchChange,
  onExpandAll,
  onCollapseAll,
}: SchedulerToolbarProps) {

  const [
    viewMenuOpen,
    setViewMenuOpen,
  ] = useState(false);

  const [
    menuPosition,
    setMenuPosition,
  ] = useState<MenuPosition>({
    top: 0,
    right: 0,
  });

  const viewButtonRef =
    useRef<HTMLButtonElement | null>(
      null
    );

  const viewWrapperRef =
    useRef<HTMLDivElement | null>(
      null
    );

  /* =========================================================
     VIEW LABEL
     ========================================================= */

  const viewLabel =
    viewMode === "list"
      ? "List only"
      : viewMode === "gantt"
      ? "Gantt only"
      : "List & Gantt";

  /* =========================================================
     DROPDOWN POSITION
     ========================================================= */

  function updateMenuPosition() {

    const button =
      viewButtonRef.current;

    if (!button) {
      return;
    }

    const rect =
      button.getBoundingClientRect();

    setMenuPosition({
      top:
        rect.bottom + 6,

      right:
        Math.max(
          8,
          window.innerWidth -
            rect.right
        ),
    });
  }

  /* =========================================================
     OPEN / CLOSE POSITIONING
     ========================================================= */

  useEffect(() => {

    if (!viewMenuOpen) {
      return;
    }

    updateMenuPosition();

    function reposition() {
      updateMenuPosition();
    }

    window.addEventListener(
      "resize",
      reposition
    );

    window.addEventListener(
      "scroll",
      reposition,
      true
    );

    return () => {

      window.removeEventListener(
        "resize",
        reposition
      );

      window.removeEventListener(
        "scroll",
        reposition,
        true
      );

    };

  }, [
    viewMenuOpen,
  ]);

  /* =========================================================
     OUTSIDE CLICK
     ========================================================= */

  useEffect(() => {

    if (!viewMenuOpen) {
      return;
    }

    function handleOutsideClick(
      event: MouseEvent
    ) {

      const target =
        event.target as Node;

      if (
        viewWrapperRef.current?.contains(
          target
        )
      ) {
        return;
      }

      const menu =
        document.getElementById(
          "scheduler-view-menu"
        );

      if (
        menu?.contains(
          target
        )
      ) {
        return;
      }

      setViewMenuOpen(
        false
      );
    }

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    return () => {

      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

    };

  }, [
    viewMenuOpen,
  ]);

  /* =========================================================
     CHANGE VIEW
     ========================================================= */

  function changeView(
    mode: SchedulerViewMode
  ) {

    onViewModeChange(
      mode
    );

    setViewMenuOpen(
      false
    );
  }

  /* =========================================================
     DROPDOWN
     ========================================================= */

  const viewMenu =
    viewMenuOpen &&
    typeof document !==
      "undefined"
      ? createPortal(
          <div
            id="scheduler-view-menu"

            className="
              scheduler-view-menu
              scheduler-view-menu-portal
            "

            style={{
              position:
                "fixed",

              top:
                menuPosition.top,

              right:
                menuPosition.right,

              left:
                "auto",

              zIndex:
                999999,

              width:
                190,

              maxHeight:
                "calc(100vh - 16px)",

              overflowY:
                "auto",
            }}
          >

            {/* LIST + GANTT */}

            <button
              type="button"

              className={[
                "scheduler-view-menu-item",

                viewMode ===
                "split"
                  ? "active"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}

              onClick={() =>
                changeView(
                  "split"
                )
              }
            >

              <span>
                ▤
              </span>

              <span>
                List &amp; Gantt
              </span>

              {viewMode ===
                "split" && (
                <span className="view-check">
                  ✓
                </span>
              )}

            </button>

            {/* LIST ONLY */}

            <button
              type="button"

              className={[
                "scheduler-view-menu-item",

                viewMode ===
                "list"
                  ? "active"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}

              onClick={() =>
                changeView(
                  "list"
                )
              }
            >

              <span>
                ☷
              </span>

              <span>
                List only
              </span>

              {viewMode ===
                "list" && (
                <span className="view-check">
                  ✓
                </span>
              )}

            </button>

            {/* GANTT ONLY */}

            <button
              type="button"

              className={[
                "scheduler-view-menu-item",

                viewMode ===
                "gantt"
                  ? "active"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}

              onClick={() =>
                changeView(
                  "gantt"
                )
              }
            >

              <span>
                ▥
              </span>

              <span>
                Gantt only
              </span>

              {viewMode ===
                "gantt" && (
                <span className="view-check">
                  ✓
                </span>
              )}

            </button>

          </div>,

          document.body
        )
      : null;

  /* =========================================================
     RENDER
     ========================================================= */

  return (
    <>
      <div
        className="schedule-reference-toolbar"
      >

        {/* ===================================================
            LEFT CONTROLS
            =================================================== */}

        <div
          className="schedule-toolbar-left"
        >

          <button
            type="button"
            className="schedule-tool-button"
          >
            <span
              className="schedule-tool-icon"
            >
              ☷
            </span>

            Group
          </button>

          <button
            type="button"
            className="schedule-tool-button"

            onClick={
              onExpandAll
            }
          >
            Expand
          </button>

          <button
            type="button"
            className="schedule-tool-button"

            onClick={
              onCollapseAll
            }
          >
            Collapse
          </button>

          <span
            className="schedule-toolbar-divider"
          />

          <button
            type="button"
            className="schedule-tool-icon-button"

            title="Sort"
          >
            ↕
          </button>

        </div>

        {/* ===================================================
            RIGHT CONTROLS
            =================================================== */}

        <div
          className="schedule-toolbar-right"
        >

          {/* SEARCH */}

          <div
            className="schedule-reference-search"
          >

            <span
              className="schedule-search-icon"
            >
              ⌕
            </span>

            <input
              type="text"

              value={
                searchValue
              }

              onChange={(
                event
              ) =>
                onSearchChange(
                  event.target.value
                )
              }

              placeholder="Search activity..."

              aria-label="Search activity"
            />

            {searchValue && (
              <button
                type="button"

                className="schedule-search-clear"

                onClick={() =>
                  onSearchChange(
                    ""
                  )
                }

                title="Clear search"
              >
                ×
              </button>
            )}

          </div>

          {/* FILTER */}

          <button
            type="button"

            className="schedule-square-button"

            title="Filter"
          >
            ▾
          </button>

          {/* VIEW */}

          <div
            ref={
              viewWrapperRef
            }

            className="scheduler-view-wrapper"
          >

            <button
              ref={
                viewButtonRef
              }

              type="button"

              className="schedule-view-selector"

              onClick={() => {

                updateMenuPosition();

                setViewMenuOpen(
                  (current) =>
                    !current
                );

              }}
            >

              <span
                className="schedule-view-icon"
              >
                ▤
              </span>

              <span>
                {viewLabel}
              </span>

              <span
                className="schedule-button-chevron"
              >
                ⌄
              </span>

            </button>

          </div>

        </div>

      </div>

      {viewMenu}

    </>
  );
}