import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";
import type { Activity } from "../../../types/domain";

export function DeleteActivityModal({
  activity,
  childCount,
  dependencyCount,
  commentCount,
  onClose,
  onConfirm,
}: {
  activity: Activity;
  childCount: number;
  dependencyCount: number;
  commentCount: number;
  onClose: () => void;
  onConfirm: (reason: string) => string | null | Promise<string | null>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const blocked = childCount > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4">
      <div className="w-full max-w-md rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line-soft px-5 py-4">
          <h3 className="font-semibold text-ink">Delete activity</h3>
          <button type="button" onClick={onClose} className="text-ink-muted hover:text-ink-secondary" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3 px-5 py-4">
          <p className="text-sm text-ink">
            Soft-delete <span className="font-medium">{activity.code} · {activity.name}</span>? The activity will leave
            the active schedule. Comments and history are kept.
          </p>
          {blocked && (
            <div className="flex gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              This activity contains sub-activities and cannot be deleted until its children are handled.
            </div>
          )}
          {!blocked && (
            <ul className="list-inside list-disc text-xs text-ink-secondary">
              <li>{dependencyCount} active dependency link{dependencyCount === 1 ? "" : "s"} will be deactivated (audit retained).</li>
              <li>{commentCount} comment{commentCount === 1 ? "" : "s"} will remain with this activity.</li>
              <li>History records are never deleted.</li>
            </ul>
          )}
          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-ink-muted">Deletion reason</label>
            <input
              value={reason}
              disabled={blocked}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Duplicate activity"
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink disabled:bg-elevated disabled:text-ink-muted"
            />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-line-soft px-5 py-4">
          <button type="button" onClick={onClose} className="px-3.5 py-2 text-sm text-ink-secondary hover:text-ink">
            Cancel
          </button>
          <button
            type="button"
            disabled={blocked}
            onClick={() => {
              void Promise.resolve(onConfirm(reason)).then((err) => {
                if (err) setError(err);
              });
            }}
            className="rounded-md bg-danger px-3.5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
