import { useState } from "react";
import { History } from "lucide-react";
import type { ActivityVersion, DependencyVersion, ScheduleVersion } from "../../../types/domain";
import { usePlatform } from "../../../app/PlatformProvider";
import { userName } from "../../../data/seed";
import { fmtDateTime, fmtShort } from "../utils/dates";
import { partitionScheduleVersions } from "../../../services/scheduleSnapshot";

export function VersionHistoryPanel({ scheduleId }: { scheduleId: string }) {
  const platform = usePlatform();
  const versions = platform.versionsForSchedule(scheduleId);
  const { current, previous } = partitionScheduleVersions(versions, scheduleId);
  const [openId, setOpenId] = useState<string | null>(null);
  const picture = openId ? platform.scheduleVersionPicture(openId) : null;

  if (!current) return null;

  return (
    <div className="mt-3 rounded-md border border-line bg-elevated px-3 py-2">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
        <History size={12} />
        Version history
      </div>
      <p className="mb-2 text-[11px] text-ink-muted">
        What the schedule looked like when committed. Separate from Activity History (who changed what and when).
        Historical versions are read-only pictures. They do not change the live Gantt.
      </p>
      <VersionCard
        version={current}
        kind="current"
        createdBy={userName(platform.state, current.created_by)}
        onOpen={() => setOpenId(current.id)}
      />
      {previous.length > 0 && (
        <div className="mt-2 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Previous</p>
          {previous.map((v) => (
            <VersionCard
              key={v.id}
              version={v}
              kind="previous"
              createdBy={userName(platform.state, v.created_by)}
              onOpen={() => setOpenId(v.id)}
            />
          ))}
        </div>
      )}
      {picture && (
        <VersionPictureModal
          picture={picture}
          createdBy={userName(platform.state, picture.version.created_by)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}

function VersionCard({
  version,
  kind,
  createdBy,
  onOpen,
}: {
  version: ScheduleVersion;
  kind: "current" | "previous";
  createdBy: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={
        "flex w-full items-start justify-between gap-3 rounded-md border px-2.5 py-2 text-left hover:bg-elevated " +
        (kind === "current" ? "border-ink bg-surface" : "border-line bg-surface")
      }
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-ink">{version.version_label}</span>
          <span className="text-[11px] text-ink-muted">#{version.version_number}</span>
          {kind === "current" && (
            <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              Current
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Committed {fmtDateTime(version.created_at)} · By {createdBy}
        </p>
        <p className="text-[11px] text-ink-muted">Data date {fmtShort(version.data_date)}</p>
        {version.notes && <p className="mt-0.5 text-[11px] text-ink-secondary">{version.notes}</p>}
      </div>
      <span className="shrink-0 text-[11px] text-ink-muted">View picture</span>
    </button>
  );
}

function VersionPictureModal({
  picture,
  createdBy,
  onClose,
}: {
  picture: { version: ScheduleVersion; activities: ActivityVersion[]; dependencies: DependencyVersion[] };
  createdBy: string;
  onClose: () => void;
}) {
  const { version, activities, dependencies } = picture;
  const names = Object.fromEntries(activities.map((a) => [a.activity_id, `${a.code} ${a.name}`]));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-overlay p-4">
      <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-lg border border-line bg-surface p-5">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold text-ink">
              {version.version_label}
              {version.is_current ? " · Current" : " · Previous"}
            </h3>
            <p className="text-xs text-ink-secondary">
              Read-only committed picture · By {createdBy} · {fmtDateTime(version.created_at)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-sm text-ink-secondary hover:text-ink">
            Close
          </button>
        </div>
        <p className="mb-3 rounded-md border border-amber-100 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
          This is not the live schedule. Opening it does not restore, compare, or edit activities.
        </p>
        <p className="text-xs font-semibold uppercase text-ink-muted">Activities in this version ({activities.length})</p>
        <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto text-xs text-ink-secondary">
          {activities.map((a) => (
            <li key={a.id} className={a.deleted_at ? "text-ink-muted line-through" : ""}>
              {a.code} · {a.name}
              <span className="text-ink-muted">
                {" "}
                {fmtShort(a.start_date)}–{fmtShort(a.finish_date)} · {a.percent_complete}%
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs font-semibold uppercase text-ink-muted">
          Dependencies in this version ({dependencies.length})
        </p>
        <ul className="mt-1 space-y-1 text-xs text-ink-secondary">
          {dependencies.length === 0 && <li className="text-ink-muted">None</li>}
          {dependencies.map((d) => (
            <li key={d.id} className={d.deleted_at ? "text-ink-muted line-through" : ""}>
              {names[d.predecessor_activity_id] ?? d.predecessor_activity_id} → {names[d.successor_activity_id] ?? d.successor_activity_id}{" "}
              <span className="font-mono text-ink-muted">
                {d.type} {d.lag_days >= 0 ? "+" : ""}
                {d.lag_days}d
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
