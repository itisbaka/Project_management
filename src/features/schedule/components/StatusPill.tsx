import { ActivityStatus } from "../../../types/domain";

export const STATUS_STYLE: Record<
  string,
  { dot: string; bg: string; text: string; bar: string }
> = {
  [ActivityStatus.NOT_STARTED]: { dot: "#94A3B8", bg: "#F1F5F9", text: "#475569", bar: "#CBD5E1" },
  [ActivityStatus.ON_TRACK]: { dot: "#2563EB", bg: "#EFF6FF", text: "#1D4ED8", bar: "#60A5FA" },
  [ActivityStatus.AT_RISK]: { dot: "#D97706", bg: "#FFFBEB", text: "#B45309", bar: "#FBBF24" },
  [ActivityStatus.DELAYED]: { dot: "#DC2626", bg: "#FEF2F2", text: "#B91C1C", bar: "#F87171" },
  [ActivityStatus.COMPLETE]: { dot: "#059669", bg: "#ECFDF5", text: "#047857", bar: "#34D399" },
};

export function StatusPill({ status }: { status: string }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE[ActivityStatus.NOT_STARTED];
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium"
      style={{ background: s.bg, color: s.text }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.dot }} />
      {status}
    </span>
  );
}
