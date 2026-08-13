import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  ChevronRight, ChevronDown, Search, Filter, Plus, Calendar, ChevronLeft,
  ZoomIn, ZoomOut, RefreshCw, X, Check, AlertTriangle, Flag, Clock,
  Users, FolderTree, LayoutDashboard, ArrowLeft, GitBranch, MessageSquare,
  CircleCheck, CircleDot, CircleAlert, Circle, ChevronUp, Link2, Trash2
} from "lucide-react";

/* ============================== CONSTANTS ============================== */

const STATUS = {
  NOT_STARTED: "Not Started",
  ON_TRACK: "On Track",
  AT_RISK: "At Risk",
  DELAYED: "Delayed",
  COMPLETE: "Complete",
};

const STATUS_STYLE = {
  [STATUS.NOT_STARTED]: { dot: "#94A3B8", bg: "#F1F5F9", text: "#475569", bar: "#CBD5E1" },
  [STATUS.ON_TRACK]:    { dot: "#2563EB", bg: "#EFF6FF", text: "#1D4ED8", bar: "#60A5FA" },
  [STATUS.AT_RISK]:     { dot: "#D97706", bg: "#FFFBEB", text: "#B45309", bar: "#FBBF24" },
  [STATUS.DELAYED]:     { dot: "#DC2626", bg: "#FEF2F2", text: "#B91C1C", bar: "#F87171" },
  [STATUS.COMPLETE]:    { dot: "#059669", bg: "#ECFDF5", text: "#047857", bar: "#34D399" },
};

const ZOOM_LEVELS = [
  { key: "week", label: "Week", dayWidth: 26 },
  { key: "month", label: "Month", dayWidth: 9 },
  { key: "quarter", label: "Quarter", dayWidth: 3.4 },
];

const LEFT_COLW = { id: 66, name: 230, start: 80, finish: 80, pct: 56 };
const LEFT_WIDTH = Object.values(LEFT_COLW).reduce((a, b) => a + b, 0);
const ROW_H = 36;

/* ============================== DATE HELPERS ============================== */

const D = (s) => new Date(s + "T00:00:00");
const fmt = (d) => {
  const dt = typeof d === "string" ? D(d) : d;
  return dt.toISOString().slice(0, 10);
};
const fmtShort = (s) => {
  const dt = D(s);
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
};
const addDays = (s, n) => {
  const dt = D(s);
  dt.setDate(dt.getDate() + n);
  return fmt(dt);
};
const diffDays = (a, b) => Math.round((D(b) - D(a)) / 86400000);
const todayStr = fmt(new Date());

/* ============================== SEED DATA ============================== */

function seedActivities() {
  // Flat list; parentId null = root. Dates anchored around the schedule data date.
  const rows = [
    // code, name, parentId(temp key), start, finish, pct, status, isMilestone, isCritical, predecessors(temp keys), comments
    ["01", "Pre-Construction", null, "2026-06-01", "2026-06-20", 100, STATUS.COMPLETE, false, false, [], []],
    ["01.01", "Site Preparation", "01", "2026-06-01", "2026-06-08", 100, STATUS.COMPLETE, false, false, [], []],
    ["01.02", "Survey & Setting Out", "01", "2026-06-06", "2026-06-12", 100, STATUS.COMPLETE, false, true, ["01.01"], []],
    ["01.03", "Statutory Approvals Received", "01", "2026-06-20", "2026-06-20", 100, STATUS.COMPLETE, true, false, ["01.02"], []],

    ["02", "Foundation", null, "2026-06-13", "2026-07-25", 68, STATUS.DELAYED, false, false, [], []],
    ["02.01", "Excavation", "02", "2026-06-13", "2026-06-24", 100, STATUS.DELAYED, false, true, ["01.02"],
      [{ author: "S. Kumar", date: "2026-06-25", text: "Completed 2 days late due to rock strata at the north-east corner." }]],
    ["02.02", "PCC", "02", "2026-06-25", "2026-06-30", 100, STATUS.COMPLETE, false, false, ["02.01"], []],
    ["02.03", "Reinforcement (Footing)", "02", "2026-07-01", "2026-07-08", 100, STATUS.COMPLETE, false, false, ["02.02"], []],
    ["02.04", "Footing Concrete", "02", "2026-07-01", "2026-07-15", 55, STATUS.AT_RISK, false, false, [], []],
    ["02.04.01", "Reinforcement", "02.04", "2026-07-01", "2026-07-08", 100, STATUS.COMPLETE, false, false, ["02.03"], []],
    ["02.04.02", "Concrete Pour", "02.04", "2026-07-09", "2026-07-15", 10, STATUS.AT_RISK, false, true, ["02.04.01"],
      [{ author: "R. Fernandes", date: "2026-08-11", text: "Pour delayed — awaiting ready-mix supplier confirmation for Grade M30." }]],
    ["02.05", "Backfilling", "02", "2026-07-16", "2026-07-22", 0, STATUS.NOT_STARTED, false, false, ["02.04"], []],
    ["02.06", "Foundation Complete", "02", "2026-07-25", "2026-07-25", 0, STATUS.NOT_STARTED, true, false, ["02.05"], []],

    ["03", "Structure", null, "2026-07-16", "2026-09-20", 12, STATUS.ON_TRACK, false, false, [], []],
    ["03.01", "Column Reinforcement (GF)", "03", "2026-07-16", "2026-07-26", 40, STATUS.ON_TRACK, false, false, [], []],
    ["03.02", "Column Concrete (GF)", "03", "2026-07-27", "2026-08-02", 0, STATUS.NOT_STARTED, false, false, ["03.01"], []],
    ["03.03", "Beam Reinforcement (GF)", "03", "2026-08-03", "2026-08-10", 0, STATUS.NOT_STARTED, false, false, ["03.02"], []],
    ["03.04", "Beam & Slab Concrete (GF)", "03", "2026-08-11", "2026-08-18", 0, STATUS.NOT_STARTED, false, false, ["03.03"], []],
    ["03.05", "Structure Complete", "03", "2026-09-20", "2026-09-20", 0, STATUS.NOT_STARTED, true, false, ["03.04"], []],

    ["04", "Masonry", null, "2026-08-11", "2026-09-15", 0, STATUS.NOT_STARTED, false, false, [], []],
    ["04.01", "Ground Floor Blockwork", "04", "2026-08-11", "2026-08-25", 0, STATUS.NOT_STARTED, false, false, ["03.04"], []],
    ["04.02", "First Floor Blockwork", "04", "2026-08-26", "2026-09-15", 0, STATUS.NOT_STARTED, false, false, ["04.01"], []],
  ];

  const idOf = {};
  rows.forEach((r) => (idOf[r[0]] = "act_" + r[0].replace(/\./g, "_")));

  return rows.map((r) => ({
    id: idOf[r[0]],
    code: r[0],
    name: r[1],
    parentId: r[2] ? idOf[r[2]] : null,
    start: r[3],
    finish: r[4],
    percent: r[5],
    status: r[6],
    isMilestone: r[7],
    isCritical: r[8],
    predecessors: r[9].map((k) => ({ id: idOf[k], type: "FS" })),
    comments: r[10],
    lastUpdated: "2026-08-11",
  }));
}

function seedProjects() {
  return [
    {
      id: "proj_1",
      name: "Residential Tower Construction",
      scheduleName: "Main Construction Schedule",
      dataDate: "2026-08-11",
      version: "v3.2",
      createdBy: "A. Mehta",
      startDate: "2026-06-01",
      finishDate: "2026-09-20",
      lastUpdated: "2026-08-11 09:40",
    },
    {
      id: "proj_2",
      name: "Riverside Commercial Complex",
      scheduleName: "Schedule Tracking",
      dataDate: "2026-07-25",
      version: "v1.4",
      createdBy: "P. Nair",
      startDate: "2026-05-15",
      finishDate: "2027-02-10",
      lastUpdated: "2026-08-05 17:12",
    },
    {
      id: "proj_3",
      name: "Hillview Villas — Phase 2",
      scheduleName: "Interior Fit-out Schedule",
      dataDate: "2026-08-01",
      version: "v2.0",
      createdBy: "S. Kumar",
      startDate: "2026-04-01",
      finishDate: "2026-08-30",
      lastUpdated: "2026-08-10 11:05",
    },
  ];
}

/* ============================== TREE / ROLLUP HELPERS ============================== */

function childrenOf(activities, parentId) {
  return activities.filter((a) => a.parentId === parentId);
}
function isLeaf(activities, id) {
  return !activities.some((a) => a.parentId === id);
}
function getDescendantIds(activities, id) {
  const out = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop();
    childrenOf(activities, cur).forEach((c) => {
      out.push(c.id);
      stack.push(c.id);
    });
  }
  return out;
}
function getAncestorIds(activities, id) {
  const out = [];
  let cur = activities.find((a) => a.id === id);
  while (cur && cur.parentId) {
    out.push(cur.parentId);
    cur = activities.find((a) => a.id === cur.parentId);
  }
  return out;
}

// Rolled-up display fields: leaves use their own stored data;
// group (parent) activities derive start/finish/percent/status/critical from children.
// DEMO ASSUMPTION: parent % complete = duration-weighted average of children's rolled-up %.
function computeRollups(activities) {
  const byId = {};
  activities.forEach((a) => (byId[a.id] = a));
  const cache = {};

  function rollup(id) {
    if (cache[id]) return cache[id];
    const a = byId[id];
    const kids = childrenOf(activities, id);
    if (kids.length === 0) {
      const dur = Math.max(1, diffDays(a.start, a.finish));
      const result = {
        start: a.start,
        finish: a.finish,
        percent: a.percent,
        status: a.status,
        isCritical: a.isCritical,
        duration: dur,
        isLeaf: true,
      };
      cache[id] = result;
      return result;
    }
    const kidRollups = kids.map((k) => rollup(k.id));
    const start = kidRollups.reduce((m, k) => (k.start < m ? k.start : m), kidRollups[0].start);
    const finish = kidRollups.reduce((m, k) => (k.finish > m ? k.finish : m), kidRollups[0].finish);
    const totalDur = kidRollups.reduce((s, k) => s + k.duration, 0) || 1;
    const percent = Math.round(
      kidRollups.reduce((s, k) => s + k.percent * k.duration, 0) / totalDur
    );
    const anyDelayed = kidRollups.some((k) => k.status === STATUS.DELAYED);
    const anyAtRisk = kidRollups.some((k) => k.status === STATUS.AT_RISK);
    const allComplete = kidRollups.every((k) => k.status === STATUS.COMPLETE);
    const anyInProgress = kidRollups.some(
      (k) => k.status === STATUS.ON_TRACK || (k.percent > 0 && k.percent < 100)
    );
    let status = STATUS.NOT_STARTED;
    if (allComplete) status = STATUS.COMPLETE;
    else if (anyDelayed) status = STATUS.DELAYED;
    else if (anyAtRisk) status = STATUS.AT_RISK;
    else if (anyInProgress || percent > 0) status = STATUS.ON_TRACK;
    const isCritical = kidRollups.some((k) => k.isCritical);
    const duration = Math.max(1, diffDays(start, finish));
    const result = { start, finish, percent, status, isCritical, duration, isLeaf: false };
    cache[id] = result;
    return result;
  }

  activities.forEach((a) => rollup(a.id));
  return cache;
}

function nextCode(activities, parentId) {
  const siblings = childrenOf(activities, parentId);
  const n = siblings.length + 1;
  if (!parentId) return String(n).padStart(2, "0");
  const parent = activities.find((a) => a.id === parentId);
  return `${parent.code}.${String(n).padStart(2, "0")}`;
}

function reachable(activities, fromId, toId, extraEdge) {
  // Can we reach toId starting from fromId, following predecessor->successor edges
  // (edge direction: predecessor -> its successors)?
  const bySuccessors = {};
  activities.forEach((a) => {
    a.predecessors.forEach((p) => {
      (bySuccessors[p.id] = bySuccessors[p.id] || []).push(a.id);
    });
  });
  if (extraEdge) {
    (bySuccessors[extraEdge.from] = bySuccessors[extraEdge.from] || []).push(extraEdge.to);
  }
  const seen = new Set([fromId]);
  const stack = [fromId];
  while (stack.length) {
    const cur = stack.pop();
    if (cur === toId) return true;
    (bySuccessors[cur] || []).forEach((n) => {
      if (!seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    });
  }
  return false;
}

/* ============================== SMALL UI PRIMITIVES ============================== */

function StatusPill({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE[STATUS.NOT_STARTED];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap"
      style={{ background: s.bg, color: s.text }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.dot }} />
      {status}
    </span>
  );
}

function IconBtn({ icon: Icon, label, onClick, active, size = 16 }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={
        "flex items-center gap-1.5 px-2.5 py-1.5 rounded text-sm border transition-colors " +
        (active
          ? "bg-slate-900 text-white border-slate-900"
          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900")
      }
    >
      <Icon size={size} />
      {label ? <span>{label}</span> : null}
    </button>
  );
}

/* ============================== PROJECTS SCREEN ============================== */

function ProjectsScreen({ projects, onOpen }) {
  return (
    <div className="min-h-full bg-slate-50">
      <div className="max-w-6xl mx-auto px-8 py-10">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Projects</h1>
        </div>
        <p className="text-sm text-slate-500 mb-8">Select a project to open its schedule.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => onOpen(p.id)}
              className="text-left bg-white border border-slate-200 rounded-lg p-5 hover:border-slate-400 hover:shadow-sm transition-all group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-9 h-9 rounded bg-slate-900 text-white flex items-center justify-center text-xs font-semibold">
                  {p.name.slice(0, 2).toUpperCase()}
                </div>
                <span className="text-xs font-mono text-slate-400 border border-slate-200 rounded px-1.5 py-0.5">
                  {p.version}
                </span>
              </div>
              <h3 className="font-semibold text-slate-900 group-hover:text-slate-950 mb-0.5">{p.name}</h3>
              <p className="text-xs text-slate-500 mb-4">{p.scheduleName} — {fmtShort(p.dataDate)}</p>

              <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100">
                <span>Created by <span className="text-slate-700">{p.createdBy}</span></span>
                <span>Updated {p.lastUpdated.split(" ")[0]}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================== DASHBOARD ============================== */

function DashboardScreen({ project, activities, rollups, onOpenSchedule }) {
  const leafs = activities.filter((a) => isLeaf(activities, a.id));
  const completed = leafs.filter((a) => rollups[a.id].status === STATUS.COMPLETE);
  const delayed = leafs.filter((a) => rollups[a.id].status === STATUS.DELAYED);
  const upcoming = leafs
    .filter((a) => a.percent === 0 && a.start >= todayStr)
    .sort((a, b) => (a.start < b.start ? -1 : 1))
    .slice(0, 5);
  const milestones = activities.filter((a) => a.isMilestone);
  const roots = childrenOf(activities, null);
  const overall = Math.round(
    roots.reduce((s, r) => s + rollups[r.id].percent * rollups[r.id].duration, 0) /
      Math.max(1, roots.reduce((s, r) => s + rollups[r.id].duration, 0))
  );

  const Stat = ({ label, value, sub, tone }) => (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className={"text-2xl font-semibold " + (tone || "text-slate-900")}>{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );

  return (
    <div className="min-h-full bg-slate-50">
      <div className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">{project.name}</h1>
            <p className="text-sm text-slate-500">Overview</p>
          </div>
          <button
            onClick={onOpenSchedule}
            className="px-3.5 py-2 bg-slate-900 text-white text-sm rounded font-medium hover:bg-slate-800"
          >
            Open Schedule →
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <Stat label="Overall Progress" value={overall + "%"} />
          <Stat label="Schedule Status" value={delayed.length ? "Delayed" : "On Track"} tone={delayed.length ? "text-red-600" : "text-emerald-600"} />
          <Stat label="Completed Activities" value={`${completed.length} / ${leafs.length}`} />
          <Stat label="Delayed Activities" value={delayed.length} tone={delayed.length ? "text-red-600" : "text-slate-900"} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <Clock size={15} className="text-slate-400" /> Upcoming Activities
            </h3>
            <div className="space-y-2">
              {upcoming.length === 0 && <p className="text-sm text-slate-400">Nothing scheduled to start soon.</p>}
              {upcoming.map((a) => (
                <div key={a.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{a.name}</span>
                  <span className="text-xs text-slate-400 font-mono">{fmtShort(a.start)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <Flag size={15} className="text-slate-400" /> Key Milestones
            </h3>
            <div className="space-y-2">
              {milestones.map((a) => (
                <div key={a.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{a.name}</span>
                  <StatusPill status={rollups[a.id].status} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {delayed.length > 0 && (
          <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-red-800 mb-2 flex items-center gap-2">
              <AlertTriangle size={15} /> Delayed Activities
            </h3>
            <div className="space-y-1.5">
              {delayed.map((a) => (
                <div key={a.id} className="text-sm text-red-700 flex justify-between">
                  <span>{a.name}</span>
                  <span className="font-mono text-xs">was due {fmtShort(a.finish)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================== ADD ACTIVITY MODAL ============================== */

function AddActivityModal({ activities, selected, onClose, onCreate }) {
  const [mode, setMode] = useState(selected ? "child" : "root");
  const [name, setName] = useState("");
  const [start, setStart] = useState(todayStr);
  const [finish, setFinish] = useState(addDays(todayStr, 5));
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState(STATUS.NOT_STARTED);
  const [isMilestone, setIsMilestone] = useState(false);

  const parentId =
    mode === "child" ? selected?.id : mode === "sibling" ? selected?.parentId ?? null : null;

  const canSubmit = name.trim().length > 0 && start && (isMilestone || finish >= start);

  return (
    <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900">Add Activity</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4 overflow-y-auto" style={{ maxHeight: "70vh" }}>
          {selected && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Placement</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setMode("sibling")}
                  className={
                    "flex-1 text-sm px-3 py-2 rounded border " +
                    (mode === "sibling" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-600")
                  }
                >
                  Add sibling
                </button>
                <button
                  onClick={() => setMode("child")}
                  className={
                    "flex-1 text-sm px-3 py-2 rounded border " +
                    (mode === "child" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-600")
                  }
                >
                  Add sub-activity
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                {mode === "sibling"
                  ? `New activity will sit next to "${selected.name}".`
                  : `New activity will be a child of "${selected.name}".`}
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Activity name</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Slab Curing"
              className="w-full border border-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={isMilestone} onChange={(e) => setIsMilestone(e.target.checked)} />
            This is a milestone (zero duration)
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Start date</label>
              <input
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (isMilestone) setFinish(e.target.value);
                }}
                className="w-full border border-slate-200 rounded px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Finish date</label>
              <input
                type="date"
                value={isMilestone ? start : finish}
                disabled={isMilestone}
                onChange={(e) => setFinish(e.target.value)}
                className="w-full border border-slate-200 rounded px-2.5 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">% Complete</label>
              <input
                type="number" min={0} max={100}
                value={percent}
                onChange={(e) => setPercent(Math.max(0, Math.min(100, Number(e.target.value))))}
                className="w-full border border-slate-200 rounded px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full border border-slate-200 rounded px-2.5 py-2 text-sm bg-white"
              >
                {Object.values(STATUS).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-100">
          <button onClick={onClose} className="px-3.5 py-2 text-sm text-slate-600 hover:text-slate-900">
            Cancel
          </button>
          <button
            disabled={!canSubmit}
            onClick={() =>
              onCreate({
                parentId,
                name: name.trim(),
                start,
                finish: isMilestone ? start : finish,
                percent,
                status,
                isMilestone,
              })
            }
            className="px-3.5 py-2 text-sm bg-slate-900 text-white rounded font-medium disabled:opacity-40 hover:bg-slate-800"
          >
            Create Activity
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================== DETAILS PANEL ============================== */

function DetailsPanel({ activity, activities, rollups, onClose, onUpdate, onAddDependency, onRemoveDependency, onAddComment }) {
  const [tab, setTab] = useState("general");
  const [localName, setLocalName] = useState(activity.name);
  const [commentText, setCommentText] = useState("");
  const [predPick, setPredPick] = useState("");

  useEffect(() => setLocalName(activity.name), [activity.id]);

  const r = rollups[activity.id];
  const leaf = r.isLeaf;
  const remaining = Math.max(0, Math.round((r.duration * (100 - r.percent)) / 100));

  const successors = activities.filter((a) => a.predecessors.some((p) => p.id === activity.id));
  const candidatePreds = activities.filter(
    (a) =>
      a.id !== activity.id &&
      !getDescendantIds(activities, activity.id).includes(a.id) &&
      !getAncestorIds(activities, activity.id).includes(a.id) &&
      !activity.predecessors.some((p) => p.id === a.id)
  );

  const Field = ({ label, children }) => (
    <div className="mb-3">
      <label className="block text-xs font-medium text-slate-400 mb-1">{label}</label>
      {children}
    </div>
  );

  const inputCls = "w-full border border-slate-200 rounded px-2.5 py-1.5 text-sm disabled:bg-slate-50 disabled:text-slate-500";

  return (
    <div className="w-full h-full flex flex-col bg-white border-l border-slate-200">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="min-w-0">
          <p className="text-xs font-mono text-slate-400">{activity.code}</p>
          <input
            value={localName}
            onChange={(e) => setLocalName(e.target.value)}
            onBlur={() => localName.trim() && onUpdate(activity.id, { name: localName.trim() })}
            className="font-semibold text-slate-900 text-sm w-full border-none focus:outline-none focus:ring-1 focus:ring-slate-300 rounded -ml-1 px-1"
          />
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600 shrink-0 ml-2">
          <X size={16} />
        </button>
      </div>

      <div className="flex border-b border-slate-100 text-xs">
        {[
          { k: "general", label: "General" },
          { k: "deps", label: "Dependencies" },
          { k: "schedule", label: "Schedule" },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={
              "px-3.5 py-2.5 font-medium border-b-2 -mb-px " +
              (tab === t.k ? "border-slate-900 text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600")
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {tab === "general" && (
          <>
            {!leaf && (
              <div className="mb-3 text-xs bg-slate-50 border border-slate-200 rounded px-2.5 py-2 text-slate-500 flex gap-1.5">
                <FolderTree size={13} className="mt-0.5 shrink-0" />
                Group activity — dates and % complete are rolled up automatically from sub-activities.
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start date">
                <input type="date" disabled={!leaf} value={r.start} className={inputCls}
                  onChange={(e) => onUpdate(activity.id, { start: e.target.value })} />
              </Field>
              <Field label="Finish date">
                <input type="date" disabled={!leaf || activity.isMilestone} value={r.finish} className={inputCls}
                  onChange={(e) => onUpdate(activity.id, { finish: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Duration">
                <div className="text-sm text-slate-700 px-2.5 py-1.5 bg-slate-50 rounded border border-slate-100">
                  {activity.isMilestone ? "0 days (milestone)" : `${r.duration} day${r.duration === 1 ? "" : "s"}`}
                </div>
              </Field>
              <Field label="Remaining duration">
                <div className="text-sm text-slate-700 px-2.5 py-1.5 bg-slate-50 rounded border border-slate-100">
                  {activity.isMilestone ? "—" : `${remaining} day${remaining === 1 ? "" : "s"}`}
                </div>
              </Field>
            </div>
            <Field label="% Complete">
              <div className="flex items-center gap-3">
                <input
                  type="range" min={0} max={100} disabled={!leaf}
                  value={r.percent}
                  onChange={(e) => onUpdate(activity.id, { percent: Number(e.target.value) })}
                  className="flex-1 disabled:opacity-40"
                />
                <span className="text-sm font-mono text-slate-700 w-10 text-right">{r.percent}%</span>
              </div>
            </Field>
            <Field label="Status">
              {leaf ? (
                <select value={activity.status} className={inputCls + " bg-white"}
                  onChange={(e) => onUpdate(activity.id, { status: e.target.value })}>
                  {Object.values(STATUS).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              ) : (
                <StatusPill status={r.status} />
              )}
            </Field>
            <Field label="Is Critical">
              {leaf ? (
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={activity.isCritical}
                    onChange={(e) => onUpdate(activity.id, { isCritical: e.target.checked })} />
                  On the critical path
                </label>
              ) : (
                <span className="text-sm text-slate-600">{r.isCritical ? "Yes — contains critical work" : "No"}</span>
              )}
            </Field>
          </>
        )}

        {tab === "deps" && (
          <>
            <div className="mb-5">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Predecessors</h4>
              {activity.predecessors.length === 0 && <p className="text-sm text-slate-400 mb-2">None</p>}
              <div className="space-y-1.5 mb-2">
                {activity.predecessors.map((p) => {
                  const pa = activities.find((a) => a.id === p.id);
                  if (!pa) return null;
                  return (
                    <div key={p.id} className="flex items-center justify-between bg-slate-50 border border-slate-100 rounded px-2.5 py-1.5 text-sm">
                      <span className="flex items-center gap-1.5 text-slate-700 min-w-0">
                        <Link2 size={12} className="text-slate-400 shrink-0" />
                        <span className="truncate">{pa.name}</span>
                        <span className="text-xs font-mono text-slate-400 shrink-0">FS</span>
                      </span>
                      <button onClick={() => onRemoveDependency(activity.id, p.id)} className="text-slate-300 hover:text-red-500 shrink-0">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-1.5">
                <select
                  value={predPick}
                  onChange={(e) => setPredPick(e.target.value)}
                  className="flex-1 border border-slate-200 rounded px-2 py-1.5 text-xs bg-white"
                >
                  <option value="">Add predecessor…</option>
                  {candidatePreds.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
                </select>
                <button
                  disabled={!predPick}
                  onClick={() => { onAddDependency(activity.id, predPick); setPredPick(""); }}
                  className="px-2.5 py-1.5 bg-slate-900 text-white rounded text-xs disabled:opacity-30"
                >
                  Add
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-1.5">Finish-to-Start only in this MVP. Circular links are blocked automatically.</p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Successors</h4>
              {successors.length === 0 && <p className="text-sm text-slate-400">None</p>}
              <div className="space-y-1.5">
                {successors.map((s) => (
                  <div key={s.id} className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded px-2.5 py-1.5 text-sm text-slate-700">
                    <Link2 size={12} className="text-slate-400" />
                    {s.name}
                    <span className="text-xs font-mono text-slate-400 ml-auto">FS</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "schedule" && (
          <>
            <p className="text-xs text-slate-400 mb-3">Last updated {activity.lastUpdated}</p>
            <div className="space-y-3 mb-4">
              {activity.comments.length === 0 && <p className="text-sm text-slate-400">No comments yet.</p>}
              {activity.comments.map((c, i) => (
                <div key={i} className="border border-slate-100 rounded px-3 py-2 bg-slate-50">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span className="font-medium text-slate-600">{c.author}</span>
                    <span>{c.date}</span>
                  </div>
                  <p className="text-sm text-slate-700">{c.text}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add an update…"
                className="flex-1 border border-slate-200 rounded px-2.5 py-1.5 text-sm"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && commentText.trim()) {
                    onAddComment(activity.id, commentText.trim());
                    setCommentText("");
                  }
                }}
              />
              <button
                disabled={!commentText.trim()}
                onClick={() => { onAddComment(activity.id, commentText.trim()); setCommentText(""); }}
                className="px-2.5 py-1.5 bg-slate-900 text-white rounded text-xs disabled:opacity-30"
              >
                Post
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================== GANTT ROW BAR ============================== */

function GanttBar({ r, timelineStart, dayWidth, isMilestone, isGroup }) {
  const left = diffDays(timelineStart, r.start) * dayWidth;
  const width = Math.max(dayWidth, r.duration * dayWidth);
  const style = STATUS_STYLE[r.status] || STATUS_STYLE[STATUS.NOT_STARTED];

  if (isMilestone) {
    return (
      <div
        className="absolute top-1/2 -translate-y-1/2 rotate-45"
        style={{ left: left - 6, width: 12, height: 12, background: r.status === STATUS.COMPLETE ? "#059669" : "#0F172A" }}
        title={r.start}
      />
    );
  }

  return (
    <div
      className="absolute top-1/2 -translate-y-1/2 rounded"
      style={{
        left,
        width,
        height: isGroup ? 10 : 18,
        background: isGroup ? "#94A3B8" : "#E2E8F0",
        border: r.isCritical ? "1.5px solid #DC2626" : "1px solid rgba(0,0,0,0.06)",
      }}
    >
      <div
        className="h-full rounded-l"
        style={{
          width: `${Math.min(100, r.percent)}%`,
          background: style.bar,
          borderRadius: r.percent >= 100 ? 4 : "4px 0 0 4px",
        }}
      />
    </div>
  );
}

/* ============================== SCHEDULE WORKSPACE ============================== */

function ScheduleWorkspace({ project, activities, setActivities, onOpenDashboard, onBack }) {
  const [expanded, setExpanded] = useState(() => new Set(activities.filter((a) => !a.parentId).map((a) => a.id)));
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [zoom, setZoom] = useState(1); // index into ZOOM_LEVELS
  const [addModal, setAddModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(project.lastUpdated);
  const scrollRef = useRef(null);

  const rollups = useMemo(() => computeRollups(activities), [activities]);
  const dayWidth = ZOOM_LEVELS[zoom].dayWidth;

  const roots = childrenOf(activities, null);
  const overallProgress = useMemo(() => {
    const totalDur = roots.reduce((s, r) => s + rollups[r.id].duration, 0) || 1;
    return Math.round(roots.reduce((s, r) => s + rollups[r.id].percent * rollups[r.id].duration, 0) / totalDur);
  }, [roots, rollups]);

  // Visible rows (search/filter aware): keep an activity visible if it matches,
  // or if any descendant matches (so hierarchy stays navigable), respecting expand state.
  const matches = useCallback(
    (a) => {
      const term = search.trim().toLowerCase();
      const okSearch = !term || a.name.toLowerCase().includes(term) || a.code.includes(term);
      const okStatus = statusFilter === "All" || rollups[a.id].status === statusFilter;
      return okSearch && okStatus;
    },
    [search, statusFilter, rollups]
  );

  const subtreeMatches = useCallback(
    (id) => matches(activities.find((a) => a.id === id)) || getDescendantIds(activities, id).some((d) => matches(activities.find((a) => a.id === d))),
    [activities, matches]
  );

  const visibleRows = useMemo(() => {
    const isFiltering = search.trim() || statusFilter !== "All";
    const out = [];
    function walk(parentId, depth) {
      childrenOf(activities, parentId).forEach((a) => {
        if (isFiltering && !subtreeMatches(a.id)) return;
        out.push({ activity: a, depth });
        const hasKids = childrenOf(activities, a.id).length > 0;
        if (hasKids && (expanded.has(a.id) || isFiltering)) walk(a.id, depth + 1);
      });
    }
    walk(null, 0);
    return out;
  }, [activities, expanded, search, statusFilter, subtreeMatches]);

  const timelineStart = useMemo(() => {
    const starts = roots.map((r) => rollups[r.id].start);
    const min = starts.reduce((m, s) => (s < m ? s : m), starts[0] || todayStr);
    return addDays(min, -10);
  }, [roots, rollups]);
  const timelineEnd = useMemo(() => {
    const finishes = roots.map((r) => rollups[r.id].finish);
    const max = finishes.reduce((m, s) => (s > m ? s : m), finishes[0] || todayStr);
    return addDays(max, 12);
  }, [roots, rollups]);
  const totalDays = Math.max(30, diffDays(timelineStart, timelineEnd));
  const timelineWidth = totalDays * dayWidth;
  const todayLeft = diffDays(timelineStart, todayStr) * dayWidth;

  const months = useMemo(() => {
    const out = [];
    let cur = new Date(D(timelineStart).getFullYear(), D(timelineStart).getMonth(), 1);
    const end = D(timelineEnd);
    while (cur <= end) {
      const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      const segStart = cur < D(timelineStart) ? D(timelineStart) : cur;
      const segEnd = next > end ? end : next;
      const days = Math.max(1, Math.round((segEnd - segStart) / 86400000));
      out.push({ label: cur.toLocaleDateString("en-GB", { month: "short", year: "numeric" }), days });
      cur = next;
    }
    return out;
  }, [timelineStart, timelineEnd]);

  const selected = activities.find((a) => a.id === selectedId) || null;

  function toggleExpand(id) {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function updateActivity(id, patch) {
    setActivities((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...patch, lastUpdated: todayStr } : a))
    );
  }

  function addDependency(activityId, predId) {
    // Block cycle: adding edge predId -> activityId creates a cycle if activityId
    // can already reach predId via existing predecessor/successor edges.
    if (reachable(activities, activityId, predId)) {
      setToast({ type: "error", text: "Can't add — this would create a circular dependency." });
      setTimeout(() => setToast(null), 2500);
      return;
    }
    setActivities((prev) =>
      prev.map((a) => (a.id === activityId ? { ...a, predecessors: [...a.predecessors, { id: predId, type: "FS" }] } : a))
    );
  }

  function removeDependency(activityId, predId) {
    setActivities((prev) =>
      prev.map((a) => (a.id === activityId ? { ...a, predecessors: a.predecessors.filter((p) => p.id !== predId) } : a))
    );
  }

  function addComment(activityId, text) {
    setActivities((prev) =>
      prev.map((a) =>
        a.id === activityId
          ? { ...a, comments: [...a.comments, { author: "You", date: todayStr, text }], lastUpdated: todayStr }
          : a
      )
    );
  }

  function createActivity({ parentId, name, start, finish, percent, status, isMilestone }) {
    const id = "act_" + Math.random().toString(36).slice(2, 9);
    const code = nextCode(activities, parentId);
    const newAct = {
      id, code, parentId, name, start, finish, percent, status, isMilestone,
      isCritical: false, predecessors: [], comments: [], lastUpdated: todayStr,
    };
    setActivities((prev) => [...prev, newAct]);
    if (parentId) setExpanded((prev) => new Set(prev).add(parentId));
    setSelectedId(id);
    setAddModal(false);
  }

  function handleUpdateSchedule() {
    setLastUpdate(todayStr + " " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
    setToast({ type: "success", text: "Schedule updated — progress recalculated." });
    setTimeout(() => setToast(null), 2500);
  }

  const clampZoom = (n) => Math.max(0, Math.min(ZOOM_LEVELS.length - 1, n));
  const scrollToToday = () => {
    if (scrollRef.current) scrollRef.current.scrollLeft = Math.max(0, todayLeft - 200);
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="border-b border-slate-200 px-5 py-3 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={onBack} className="text-slate-400 hover:text-slate-700 shrink-0">
              <ArrowLeft size={17} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-slate-900 text-base truncate">{project.scheduleName}</h1>
                <span className="text-xs font-mono text-slate-400 border border-slate-200 rounded px-1.5 py-0.5 shrink-0">{project.version}</span>
              </div>
              <p className="text-xs text-slate-500">
                Created by <span className="text-slate-700">{project.createdBy}</span> · Data date{" "}
                <span className="text-slate-700">{fmtShort(project.dataDate)}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onOpenDashboard} className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-slate-600 hover:text-slate-900">
              <LayoutDashboard size={15} /> Dashboard
            </button>
            <button className="px-2.5 py-1.5 text-sm text-slate-600 hover:text-slate-900 border border-slate-200 rounded">Compare</button>
            <button className="px-2.5 py-1.5 text-sm text-slate-600 hover:text-slate-900 border border-slate-200 rounded">Share</button>
            <button
              onClick={handleUpdateSchedule}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-sm rounded font-medium hover:bg-slate-800"
            >
              <RefreshCw size={14} /> Update Schedule
            </button>
          </div>
        </div>

        <div className="flex items-center gap-6 mt-3 text-xs text-slate-500">
          <span>Start <b className="text-slate-700 font-medium">{fmtShort(project.startDate)}</b></span>
          <span>Finish <b className="text-slate-700 font-medium">{fmtShort(project.finishDate)}</b></span>
          <span className="flex items-center gap-1.5">
            Overall
            <span className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <span className="block h-full bg-slate-900" style={{ width: overallProgress + "%" }} />
            </span>
            <b className="text-slate-700 font-medium">{overallProgress}%</b>
          </span>
          <span>Last updated <b className="text-slate-700 font-medium">{lastUpdate}</b></span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between px-5 py-2.5 border-b border-slate-100 shrink-0 gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities"
              className="pl-8 pr-2.5 py-1.5 text-sm border border-slate-200 rounded w-52 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded px-2 py-1.5 bg-white text-slate-600"
          >
            <option>All</option>
            {Object.values(STATUS).map((s) => <option key={s}>{s}</option>)}
          </select>
          <button
            onClick={() => setAddModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 text-white text-sm rounded font-medium hover:bg-slate-800 ml-1"
          >
            <Plus size={14} /> Add Activity
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button onClick={scrollToToday} className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-slate-600 border border-slate-200 rounded hover:bg-slate-50">
            <Calendar size={13} /> Today
          </button>
          <div className="flex items-center border border-slate-200 rounded overflow-hidden">
            <button onClick={() => setZoom(clampZoom(zoom + 1))} className="px-2 py-1.5 text-slate-500 hover:bg-slate-50 border-r border-slate-200">
              <ZoomOut size={14} />
            </button>
            <span className="px-2.5 text-xs text-slate-600 font-medium w-16 text-center">{ZOOM_LEVELS[zoom].label}</span>
            <button onClick={() => setZoom(clampZoom(zoom - 1))} className="px-2 py-1.5 text-slate-500 hover:bg-slate-50 border-l border-slate-200">
              <ZoomIn size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Main split: list+gantt | details */}
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 flex flex-col min-w-0 border-r border-slate-100">
          <div ref={scrollRef} className="flex-1 overflow-auto relative">
            <div style={{ width: LEFT_WIDTH + timelineWidth, minWidth: "100%" }}>
              {/* Header row */}
              <div className="flex sticky top-0 z-20 bg-white border-b border-slate-200" style={{ height: 34 }}>
                <div className="flex sticky left-0 z-20 bg-white border-r border-slate-200 text-xs font-medium text-slate-500">
                  <div style={{ width: LEFT_COLW.id }} className="px-2 py-2">ID</div>
                  <div style={{ width: LEFT_COLW.name }} className="px-2 py-2">Activity Name</div>
                  <div style={{ width: LEFT_COLW.start }} className="px-2 py-2">Start</div>
                  <div style={{ width: LEFT_COLW.finish }} className="px-2 py-2">Finish</div>
                  <div style={{ width: LEFT_COLW.pct }} className="px-2 py-2 text-right">%</div>
                </div>
                <div className="relative flex" style={{ width: timelineWidth }}>
                  {months.map((m, i) => (
                    <div key={i} style={{ width: m.days * dayWidth }} className="border-r border-slate-100 text-xs text-slate-500 px-2 py-2 truncate">
                      {m.label}
                    </div>
                  ))}
                </div>
              </div>

              {/* Rows */}
              {visibleRows.map(({ activity: a, depth }) => {
                const r = rollups[a.id];
                const hasKids = childrenOf(activities, a.id).length > 0;
                const isSelected = selectedId === a.id;
                return (
                  <div
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className={"flex border-b border-slate-50 cursor-pointer group " + (isSelected ? "bg-blue-50/60" : "hover:bg-slate-50")}
                    style={{ height: ROW_H }}
                  >
                    <div className={"flex sticky left-0 z-10 border-r border-slate-200 items-center " + (isSelected ? "bg-blue-50" : "bg-white group-hover:bg-slate-50")}>
                      <div style={{ width: LEFT_COLW.id }} className="px-2 text-xs font-mono text-slate-400 truncate">{a.code}</div>
                      <div style={{ width: LEFT_COLW.name, paddingLeft: depth * 16 }} className="pr-2 flex items-center gap-1 text-sm text-slate-800 min-w-0">
                        {hasKids ? (
                          <button onClick={(e) => { e.stopPropagation(); toggleExpand(a.id); }} className="text-slate-400 hover:text-slate-700 shrink-0">
                            {expanded.has(a.id) ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          </button>
                        ) : (
                          <span style={{ width: 13 }} className="shrink-0" />
                        )}
                        {a.isMilestone && <Flag size={11} className="text-slate-400 shrink-0" />}
                        <span className={"truncate " + (hasKids ? "font-medium" : "")}>{a.name}</span>
                      </div>
                      <div style={{ width: LEFT_COLW.start }} className="px-2 text-xs text-slate-500 font-mono truncate">{fmtShort(r.start)}</div>
                      <div style={{ width: LEFT_COLW.finish }} className="px-2 text-xs text-slate-500 font-mono truncate">{fmtShort(r.finish)}</div>
                      <div style={{ width: LEFT_COLW.pct }} className="px-2 text-xs text-slate-600 font-mono text-right">{r.percent}%</div>
                    </div>
                    <div className="relative" style={{ width: timelineWidth }}>
                      <GanttBar r={r} timelineStart={timelineStart} dayWidth={dayWidth} isMilestone={a.isMilestone} isGroup={hasKids} />
                    </div>
                  </div>
                );
              })}

              {/* Today line overlay */}
              <div
                className="absolute top-0 bottom-0 border-l border-dashed pointer-events-none"
                style={{ left: LEFT_WIDTH + todayLeft, borderColor: "#DC2626", opacity: 0.5 }}
              />
            </div>
          </div>
        </div>

        {selected && (
          <div style={{ width: 340 }} className="shrink-0">
            <DetailsPanel
              activity={selected}
              activities={activities}
              rollups={rollups}
              onClose={() => setSelectedId(null)}
              onUpdate={updateActivity}
              onAddDependency={addDependency}
              onRemoveDependency={removeDependency}
              onAddComment={addComment}
            />
          </div>
        )}
      </div>

      {addModal && (
        <AddActivityModal
          activities={activities}
          selected={selected}
          onClose={() => setAddModal(false)}
          onCreate={createActivity}
        />
      )}

      {toast && (
        <div
          className={
            "fixed bottom-5 right-5 px-4 py-2.5 rounded shadow-lg text-sm font-medium flex items-center gap-2 z-50 " +
            (toast.type === "error" ? "bg-red-600 text-white" : "bg-slate-900 text-white")
          }
        >
          {toast.type === "error" ? <AlertTriangle size={15} /> : <Check size={15} />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

/* ============================== APP ROOT ============================== */

export default function App() {
  const [projects] = useState(seedProjects());
  const [activitiesByProject, setActivitiesByProject] = useState(() => ({ proj_1: seedActivities() }));
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [view, setView] = useState("projects"); // projects | dashboard | schedule

  const project = projects.find((p) => p.id === currentProjectId);
  const activities = currentProjectId ? activitiesByProject[currentProjectId] || seedActivities() : [];

  function openProject(id) {
    setCurrentProjectId(id);
    setActivitiesByProject((prev) => (prev[id] ? prev : { ...prev, [id]: seedActivities() }));
    setView("dashboard");
  }

  function setActivities(updater) {
    setActivitiesByProject((prev) => ({
      ...prev,
      [currentProjectId]: typeof updater === "function" ? updater(prev[currentProjectId]) : updater,
    }));
  }

  const rollups = useMemo(() => (activities.length ? computeRollups(activities) : {}), [activities]);

  return (
    <div className="w-full h-screen flex flex-col bg-slate-50 text-slate-900" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      {view === "projects" && <ProjectsScreen projects={projects} onOpen={openProject} />}

      {view === "dashboard" && project && (
        <DashboardScreen
          project={project}
          activities={activities}
          rollups={rollups}
          onOpenSchedule={() => setView("schedule")}
        />
      )}

      {view === "schedule" && project && (
        <ScheduleWorkspace
          project={project}
          activities={activities}
          setActivities={setActivities}
          onOpenDashboard={() => setView("dashboard")}
          onBack={() => setView("projects")}
        />
      )}
    </div>
  );
}