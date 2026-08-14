import { useState } from "react";
import { X } from "lucide-react";
import { ActivityStatus, type Activity } from "../../../types/domain";
import { addDays, todayStr } from "../utils/dates";
import { validateActivityFields } from "../utils/validation";

const fieldLabel = "mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-ink-muted";
const fieldControl =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink disabled:bg-elevated disabled:text-ink-muted";

export function AddActivityModal({
  selected,
  onClose,
  onCreate,
}: {
  selected: Activity | null;
  onClose: () => void;
  onCreate: (input: {
    parent_id: string | null;
    name: string;
    start_date: string;
    finish_date: string;
    percent_complete: number;
    status: Activity["status"];
    is_milestone: boolean;
  }) => string | null | Promise<string | null>;
}) {
  const [mode, setMode] = useState<"child" | "sibling" | "root">(
    selected ? (selected.is_milestone ? "sibling" : "child") : "root",
  );
  const [name, setName] = useState("");
  const [start, setStart] = useState(todayStr());
  const [finish, setFinish] = useState(addDays(todayStr(), 5));
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState<Activity["status"]>(ActivityStatus.NOT_STARTED);
  const [isMilestone, setIsMilestone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parentId = mode === "child" ? selected?.id ?? null : mode === "sibling" ? selected?.parent_id ?? null : null;
  const finishValue = isMilestone ? start : finish;

  async function submit() {
    const fieldErr = validateActivityFields({
      name,
      start_date: start,
      finish_date: finishValue,
      percent_complete: percent,
      status,
      is_milestone: isMilestone,
    });
    if (fieldErr) {
      setError(fieldErr);
      return;
    }
    const err = await onCreate({
      parent_id: parentId,
      name: name.trim(),
      start_date: start,
      finish_date: finishValue,
      percent_complete: percent,
      status,
      is_milestone: isMilestone,
    });
    if (err) setError(err);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4">
      <div className="w-full max-w-md rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line-soft px-5 py-4">
          <h3 className="font-semibold text-ink">Add Activity</h3>
          <button type="button" onClick={onClose} className="text-ink-muted hover:text-ink-secondary" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">
          {selected ? (
            <div>
              <label className={fieldLabel}>Placement</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode("sibling")}
                  className={
                    "flex-1 rounded-md border px-3 py-2 text-sm " +
                    (mode === "sibling" ? "border-ink bg-ink text-white" : "border-line text-ink-secondary hover:bg-elevated")
                  }
                >
                  Add sibling
                </button>
                <button
                  type="button"
                  disabled={selected.is_milestone}
                  onClick={() => setMode("child")}
                  className={
                    "flex-1 rounded-md border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 " +
                    (mode === "child" ? "border-ink bg-ink text-white" : "border-line text-ink-secondary hover:bg-elevated")
                  }
                >
                  Add sub-activity
                </button>
              </div>
              <p className="mt-1.5 text-xs text-ink-muted">
                {selected.is_milestone
                  ? "Milestones cannot have sub-activities. New activity will be a sibling."
                  : mode === "sibling"
                    ? `New activity will sit next to "${selected.name}".`
                    : `New activity will be a child of "${selected.name}".`}
              </p>
            </div>
          ) : (
            <p className="text-xs text-ink-secondary">No activity selected — this will be created as a root activity.</p>
          )}

          <div>
            <label className={fieldLabel}>Activity name</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Slab Curing"
              className={fieldControl}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <input
              type="checkbox"
              checked={isMilestone}
              onChange={(e) => {
                setIsMilestone(e.target.checked);
                if (e.target.checked) setFinish(start);
              }}
            />
            This is a milestone (zero duration)
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={fieldLabel}>Start date</label>
              <input
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (isMilestone) setFinish(e.target.value);
                }}
                className={fieldControl}
              />
            </div>
            <div>
              <label className={fieldLabel}>Finish date</label>
              <input
                type="date"
                value={finishValue}
                disabled={isMilestone}
                onChange={(e) => setFinish(e.target.value)}
                className={fieldControl}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={fieldLabel}>% Complete</label>
              <input
                type="number"
                min={0}
                max={100}
                value={percent}
                onChange={(e) => setPercent(Number(e.target.value))}
                className={fieldControl}
              />
            </div>
            <div>
              <label className={fieldLabel}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Activity["status"])}
                className={fieldControl}
              >
                {Object.values(ActivityStatus).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-line-soft px-5 py-4">
          <button type="button" onClick={onClose} className="px-3.5 py-2 text-sm text-ink-secondary hover:text-ink">
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className="rounded-md bg-ink px-3.5 py-2 text-sm font-medium text-white hover:bg-ink-hover"
          >
            Create Activity
          </button>
        </div>
      </div>
    </div>
  );
}
