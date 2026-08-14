export function parseDate(s: string): Date {
  return new Date(s + "T00:00:00");
}

export function fmt(d: Date | string): string {
  const dt = typeof d === "string" ? parseDate(d) : d;
  return dt.toISOString().slice(0, 10);
}

export function fmtShort(s: string): string {
  return parseDate(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export function fmtDateTime(iso: string): string {
  const dt = new Date(iso);
  return dt.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function addDays(s: string, n: number): string {
  const dt = parseDate(s);
  dt.setDate(dt.getDate() + n);
  return fmt(dt);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}

export function todayStr(): string {
  return fmt(new Date());
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Derived duration. Milestones are always 0. BUSINESS DECISION: calendar days, finish - start (not inclusive). */
export function derivedDuration(start: string, finish: string, isMilestone: boolean): number {
  if (isMilestone) return 0;
  return diffDays(start, finish);
}

/** Display lag. Negative values are lead. Does not move activity dates. */
export function formatLagDays(lag: number): string {
  if (lag === 0) return "0 days";
  if (lag > 0) return `+${lag} day${lag === 1 ? "" : "s"}`;
  const n = Math.abs(lag);
  return `-${n} day${n === 1 ? "" : "s"} (lead)`;
}
