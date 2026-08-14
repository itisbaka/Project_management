import { ActivityStatus, type Activity, type ActivityRollup } from "../../../types/domain";
import { derivedDuration } from "./dates";
import { getChildren } from "./hierarchy";

/**
 * DEMO ASSUMPTION / BUSINESS DECISION REQUIRED (OQ-003)
 *
 * Parent % complete = duration-weighted average of *immediate children's*
 * rolled-up percent, weighted by each child's derived duration.
 *
 * Using immediate children (whose percent is already rolled up) avoids
 * double-counting grandchildren. Zero-duration children (milestones) are
 * excluded from the weighted average; if every child has duration 0, a
 * simple unweighted average of child percents is used.
 *
 * This is NOT a final construction-industry progress formula.
 */
export function computeRollups(activities: Activity[]): Record<string, ActivityRollup> {
  const live = activities.filter((a) => !a.deleted_at);
  const byId: Record<string, Activity> = {};
  live.forEach((a) => {
    byId[a.id] = a;
  });
  const cache: Record<string, ActivityRollup> = {};

  function rollup(id: string): ActivityRollup {
    if (cache[id]) return cache[id];
    const a = byId[id];
    const kids = getChildren(live, id);
    if (kids.length === 0) {
      const duration = derivedDuration(a.start_date, a.finish_date, a.is_milestone);
      const result: ActivityRollup = {
        start: a.start_date,
        finish: a.finish_date,
        percent: a.percent_complete,
        status: a.status,
        isCritical: a.is_critical,
        duration,
        isLeaf: true,
      };
      cache[id] = result;
      return result;
    }

    const kidRollups = kids.map((k) => rollup(k.id));
    const start = kidRollups.reduce((m, k) => (k.start < m ? k.start : m), kidRollups[0].start);
    const finish = kidRollups.reduce((m, k) => (k.finish > m ? k.finish : m), kidRollups[0].finish);

    const weightedKids = kidRollups.filter((k) => k.duration > 0);
    let percent: number;
    if (weightedKids.length === 0) {
      percent = Math.round(kidRollups.reduce((s, k) => s + k.percent, 0) / kidRollups.length);
    } else {
      const totalDur = weightedKids.reduce((s, k) => s + k.duration, 0);
      percent = Math.round(weightedKids.reduce((s, k) => s + k.percent * k.duration, 0) / totalDur);
    }

    const anyDelayed = kidRollups.some((k) => k.status === ActivityStatus.DELAYED);
    const anyAtRisk = kidRollups.some((k) => k.status === ActivityStatus.AT_RISK);
    const allComplete = kidRollups.every((k) => k.status === ActivityStatus.COMPLETE);
    const anyInProgress = kidRollups.some(
      (k) => k.status === ActivityStatus.ON_TRACK || (k.percent > 0 && k.percent < 100),
    );

    let status: ActivityRollup["status"] = ActivityStatus.NOT_STARTED;
    if (anyDelayed) status = ActivityStatus.DELAYED;
    else if (anyAtRisk) status = ActivityStatus.AT_RISK;
    else if (allComplete) status = ActivityStatus.COMPLETE;
    else if (anyInProgress || percent > 0) status = ActivityStatus.ON_TRACK;

    const result: ActivityRollup = {
      start,
      finish,
      percent,
      status,
      isCritical: kidRollups.some((k) => k.isCritical),
      duration: derivedDuration(start, finish, false),
      isLeaf: false,
    };
    cache[id] = result;
    return result;
  }

  live.forEach((a) => rollup(a.id));
  return cache;
}

export function overallProgress(activities: Activity[], rollups: Record<string, ActivityRollup>): number {
  const roots = getChildren(activities, null);
  const weighted = roots
    .map((r) => rollups[r.id])
    .filter((r): r is ActivityRollup => Boolean(r) && r.duration > 0);
  if (weighted.length === 0) {
    if (roots.length === 0) return 0;
    return Math.round(roots.reduce((s, r) => s + (rollups[r.id]?.percent ?? 0), 0) / roots.length);
  }
  const totalDur = weighted.reduce((s, r) => s + r.duration, 0);
  return Math.round(weighted.reduce((s, r) => s + r.percent * r.duration, 0) / totalDur);
}
