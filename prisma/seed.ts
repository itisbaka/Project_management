import "dotenv/config";

import path from "path";
import crypto from "crypto";
import fs from "fs";
import ExcelJS from "exceljs";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../backend/src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
  adapter,
});

/*
 * =========================================================
 * CONFIGURATION
 * =========================================================
 */

const EXCEL_FILE = path.join(
  process.cwd(),
  "data",
  "Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
);

const MPP_DEPENDENCIES_FILE = path.join(
  process.cwd(),
  "data",
  "mpp-dependencies.json"
);

const SCHEDULE_ID =
  "b09d03ef-501b-4027-b48a-6344f848f2e6";

const VERSION_ID =
  "d9d6a6e0-4d31-4f34-8a15-000000000001";

const BATCH_SIZE = 500;

const EXPECTED_ACTIVITY_COUNT = 8477;

/*
 * =========================================================
 * TYPES
 * =========================================================
 */

interface ImportedActivity {
  sourceId: number;
  rowNumber: number;
  name: string;
  indent: number;
  durationDays: number;
  startDate: Date | null;
  finishDate: Date | null;
  percentComplete: number;
  parentSourceId: number | null;
  activityType:
    | "TASK"
    | "SUMMARY"
    | "MILESTONE";
}

interface MppTaskRecord {
  id: number | null;
  uniqueId: number | null;
  name: string | null;
  start: string | null;
  finish: string | null;
  outlineNumber: string | null;
  wbs: string | null;
  outlineLevel: number | null;
}

interface MppDependencyRecord {
  predecessor: MppTaskRecord;
  successor: MppTaskRecord;
  dependencyType:
    | "FS"
    | "SS"
    | "FF"
    | "SF"
    | string;
  lagDays: number;
}

interface MppDependencyFile {
  source: string;
  extractedAt: string;
  taskCount: number;
  dependencyCount: number;
  dependencies: MppDependencyRecord[];
}

/*
 * =========================================================
 * UUID
 * =========================================================
 */

function activityUuid(
  scheduleId: string,
  sourceId: number
): string {
  const hash = crypto
    .createHash("sha256")
    .update(
      `${scheduleId}:activity:${sourceId}`
    )
    .digest("hex");

  const hex = hash.substring(0, 32);

  const part1 = hex.substring(0, 8);
  const part2 = hex.substring(8, 12);

  const part3 =
    "4" +
    hex.substring(13, 16);

  const variant =
    (
      parseInt(
        hex.substring(16, 18),
        16
      ) &
      0x3f
    ) |
    0x80;

  const part4 =
    variant
      .toString(16)
      .padStart(2, "0") +
    hex.substring(18, 20);

  const part5 =
    hex.substring(20, 32);

  return `${part1}-${part2}-${part3}-${part4}-${part5}`;
}

/*
 * =========================================================
 * EXCEL VALUE -> STRING
 * =========================================================
 */

function excelValueToString(
  value: unknown
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return "";
  }

  if (
    typeof value === "string" ||
    typeof value === "number"
  ) {
    return String(value).trim();
  }

  if (
    typeof value === "object" &&
    "richText" in value
  ) {
    const richText =
      (
        value as {
          richText?: {
            text?: string;
          }[];
        }
      ).richText;

    if (Array.isArray(richText)) {
      return richText
        .map(
          (item) =>
            item.text ?? ""
        )
        .join("")
        .trim();
    }
  }

  if (
    typeof value === "object" &&
    "result" in value
  ) {
    return excelValueToString(
      (
        value as {
          result?: unknown;
        }
      ).result
    );
  }

  if (
    typeof value === "object" &&
    "error" in value
  ) {
    return "";
  }

  return String(value).trim();
}

/*
 * =========================================================
 * PERCENT COMPLETE
 * =========================================================
 */

function parsePercentComplete(
  value: unknown
): number {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return 0;
  }

  if (
    typeof value === "object" &&
    "result" in value
  ) {
    return parsePercentComplete(
      (
        value as {
          result?: unknown;
        }
      ).result
    );
  }

  if (
    typeof value === "number" &&
    Number.isFinite(value)
  ) {
    if (
      value >= 0 &&
      value <= 1
    ) {
      return Math.round(
        value * 100
      );
    }

    return Math.min(
      100,
      Math.max(0, value)
    );
  }

  const text =
    excelValueToString(value)
      .replace(",", ".")
      .trim();

  if (!text) {
    return 0;
  }

  const containsPercent =
    text.includes("%");

  const numeric =
    Number(
      text
        .replace("%", "")
        .trim()
    );

  if (
    !Number.isFinite(numeric)
  ) {
    return 0;
  }

  if (containsPercent) {
    return Math.min(
      100,
      Math.max(0, numeric)
    );
  }

  if (
    numeric >= 0 &&
    numeric <= 1
  ) {
    return Math.round(
      numeric * 100
    );
  }

  return Math.min(
    100,
    Math.max(0, numeric)
  );
}

/*
 * =========================================================
 * DATE PARSER
 * =========================================================
 */

function parseExcelDate(
  value: unknown
): Date | null {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  if (
    value instanceof Date &&
    !Number.isNaN(
      value.getTime()
    )
  ) {
    return new Date(
      Date.UTC(
        value.getFullYear(),
        value.getMonth(),
        value.getDate()
      )
    );
  }

  if (
    typeof value === "object" &&
    "result" in value
  ) {
    return parseExcelDate(
      (
        value as {
          result?: unknown;
        }
      ).result
    );
  }

  const text =
    excelValueToString(value);

  const match =
    text.match(
      /(\d{2})-(\d{2})-(\d{2})$/
    );

  if (match) {
    const day =
      Number(match[1]);

    const month =
      Number(match[2]);

    const year =
      2000 +
      Number(match[3]);

    const date =
      new Date(
        Date.UTC(
          year,
          month - 1,
          day
        )
      );

    if (
      !Number.isNaN(
        date.getTime()
      )
    ) {
      return date;
    }
  }

  const parsed =
    new Date(text);

  if (
    !Number.isNaN(
      parsed.getTime()
    )
  ) {
    return new Date(
      Date.UTC(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate()
      )
    );
  }

  return null;
}

/*
 * =========================================================
 * DURATION
 * =========================================================
 */

function parseDuration(
  value: unknown
): number {
  const text =
    excelValueToString(value);

  if (!text) {
    return 0;
  }

  const match =
    text.match(
      /(-?\d+(?:\.\d+)?)/
    );

  if (!match) {
    return 0;
  }

  const duration =
    Number(match[1]);

  return Number.isFinite(
    duration
  )
    ? duration
    : 0;
}

/*
 * =========================================================
 * INDENT
 * =========================================================
 */

function getActivityIndent(
  cell: ExcelJS.Cell
): number {
  const alignmentIndent =
    cell.alignment?.indent;

  if (
    typeof alignmentIndent ===
      "number" &&
    Number.isFinite(
      alignmentIndent
    )
  ) {
    return alignmentIndent;
  }

  const text =
    excelValueToString(
      cell.value
    );

  const leadingSpaces =
    text.match(
      /^(\s+)/
    )?.[1].length ?? 0;

  if (
    leadingSpaces > 0
  ) {
    return Math.floor(
      leadingSpaces / 2
    );
  }

  return 0;
}

/*
 * =========================================================
 * HEADER COLUMN DETECTION
 * =========================================================
 */

function normalizeHeader(
  value: string
): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function findColumnByHeader(
  worksheet: ExcelJS.Worksheet,
  possibleNames: string[]
): {
  column: number;
  row: number;
} | null {
  const normalizedNames =
    possibleNames.map(
      normalizeHeader
    );

  const maxHeaderRows =
    Math.min(
      worksheet.rowCount,
      50
    );

  for (
    let rowNumber = 1;
    rowNumber <=
    maxHeaderRows;
    rowNumber++
  ) {
    const row =
      worksheet.getRow(
        rowNumber
      );

    for (
      let column = 1;
      column <=
      worksheet.columnCount;
      column++
    ) {
      const value =
        normalizeHeader(
          excelValueToString(
            row.getCell(
              column
            ).value
          )
        );

      if (
        normalizedNames.includes(
          value
        )
      ) {
        return {
          column,
          row: rowNumber,
        };
      }
    }
  }

  return null;
}

/*
 * =========================================================
 * PDF-CONVERSION ARTIFACT FILTER
 * =========================================================
 */

const PDF_ARTIFACT_TEXTS =
  new Set([
    "Task",
    "Split",
    "Milestone",
    "Summary",
    "Project Summary",
    "Inactive Task",
    "Inactive Milestone",
    "Inactive Summary",
    "Manual Task",
    "Duration-only",
    "Manual Summary Rollup",
    "Manual Summary",
    "Start-only",
    "Finish-only",
    "External Tasks",
    "External Milestone",
    "Deadline",
    "Progress",
    "Manual Progress",
    "critical",
  ]);

function isPdfArtifactRow(
  row: ExcelJS.Row
): boolean {
  const first =
    excelValueToString(
      row.getCell(1).value
    ).trim();

  const second =
    excelValueToString(
      row.getCell(2).value
    ).trim();

  if (
    first === "ID" &&
    second === "Name"
  ) {
    return true;
  }

  if (
    /^Page\s+\d+$/i.test(
      first
    )
  ) {
    return true;
  }

  if (
    PDF_ARTIFACT_TEXTS.has(
      first
    )
  ) {
    return true;
  }

  const combined =
    [
      first,
      second,
      excelValueToString(
        row.getCell(3).value
      ),
    ]
      .join(" ")
      .toLowerCase();

  if (
    combined.includes(
      "deadline progress"
    ) ||
    combined.includes(
      "manual progress"
    )
  ) {
    return true;
  }

  return false;
}

/*
 * =========================================================
 * VALID ACTIVITY ROW
 * =========================================================
 */

function isValidActivityRow(
  row: ExcelJS.Row
): boolean {
  if (
    isPdfArtifactRow(row)
  ) {
    return false;
  }

  const idText =
    excelValueToString(
      row.getCell(1).value
    );

  const name =
    excelValueToString(
      row.getCell(2).value
    );

  const sourceId =
    Number(idText);

  if (
    !Number.isInteger(
      sourceId
    ) ||
    sourceId <= 0
  ) {
    return false;
  }

  if (!name) {
    return false;
  }

  const duration =
    excelValueToString(
      row.getCell(7).value
    );

  const start =
    excelValueToString(
      row.getCell(8).value
    );

  const finish =
    excelValueToString(
      row.getCell(9).value
    ) ||
    excelValueToString(
      row.getCell(10).value
    );

  if (
    !duration &&
    !start &&
    !finish
  ) {
    return false;
  }

  return true;
}

/*
 * =========================================================
 * MPP HELPERS
 * =========================================================
 */

function normalizeActivityName(
  value: string | null | undefined
): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(
      /[\u00a0\r\n\t]+/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

function dateKey(
  value: Date | null | undefined
): string {
  if (
    !value ||
    Number.isNaN(
      value.getTime()
    )
  ) {
    return "";
  }

  return [
    value.getUTCFullYear(),
    String(
      value.getUTCMonth() + 1
    ).padStart(2, "0"),
    String(
      value.getUTCDate()
    ).padStart(2, "0"),
  ].join("-");
}

function mppDateKey(
  value: string | null | undefined
): string {
  if (!value) {
    return "";
  }

  const text =
    String(value).trim();

  const iso =
    text.match(
      /(\d{4})-(\d{1,2})-(\d{1,2})/
    );

  if (iso) {
    return `${iso[1]}-${String(
      Number(iso[2])
    ).padStart(2, "0")}-${String(
      Number(iso[3])
    ).padStart(2, "0")}`;
  }

  const named =
    text.match(
      /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Za-z]{3})\s+(\d{1,2})(?:\s+\d{2}:\d{2}:\d{2}(?:\s+\S+)?)?\s+(\d{4})\b/
    );

  if (named) {
    const months: Record<
      string,
      number
    > = {
      jan: 1,
      feb: 2,
      mar: 3,
      apr: 4,
      may: 5,
      jun: 6,
      jul: 7,
      aug: 8,
      sep: 9,
      oct: 10,
      nov: 11,
      dec: 12,
    };

    const month =
      months[
        named[1].toLowerCase()
      ];

    if (month) {
      return `${named[3]}-${String(
        month
      ).padStart(
        2,
        "0"
      )}-${String(
        Number(named[2])
      ).padStart(
        2,
        "0"
      )}`;
    }
  }

  const parsed =
    new Date(text);

  if (
    !Number.isNaN(
      parsed.getTime()
    )
  ) {
    return dateKey(parsed);
  }

  return "";
}

function mppTaskKey(
  name: string | null | undefined,
  start: string | null | undefined,
  finish: string | null | undefined
): string {
  return [
    normalizeActivityName(
      name
    ),
    mppDateKey(start),
    mppDateKey(finish),
  ].join("|");
}

function mppTaskStartKey(
  name: string | null | undefined,
  start: string | null | undefined
): string {
  return [
    normalizeActivityName(
      name
    ),
    mppDateKey(start),
  ].join("|");
}

function mppTaskFinishKey(
  name: string | null | undefined,
  finish: string | null | undefined
): string {
  return [
    normalizeActivityName(
      name
    ),
    mppDateKey(finish),
  ].join("|");
}

function mppNameKey(
  name: string | null | undefined
): string {
  return normalizeActivityName(
    name
  );
}

function getMppTaskMapKey(
  task: MppTaskRecord
): string {
  if (
    task.uniqueId !== null
  ) {
    return `uid:${task.uniqueId}`;
  }

  if (
    task.id !== null
  ) {
    return `id:${task.id}`;
  }

  return `fallback:${mppTaskKey(
    task.name,
    task.start,
    task.finish
  )}`;
}

function readMppDependencyFile():
  MppDependencyFile {
  if (
    !fs.existsSync(
      MPP_DEPENDENCIES_FILE
    )
  ) {
    throw new Error(
      `MPP dependency file not found:\n${MPP_DEPENDENCIES_FILE}\n\nRun:\npy prisma\\extract-mpp-dependencies.py`
    );
  }

  const raw =
    fs.readFileSync(
      MPP_DEPENDENCIES_FILE,
      "utf-8"
    );

  const parsed =
    JSON.parse(
      raw
    ) as MppDependencyFile;

  if (
    !Array.isArray(
      parsed.dependencies
    )
  ) {
    throw new Error(
      "mpp-dependencies.json does not contain a valid dependencies array."
    );
  }

  return parsed;
}

/*
 * =========================================================
 * MPP -> EXCEL MAPPING
 *
 * IMPORTANT:
 * We never reuse an already mapped activity.
 *
 * Matching order:
 *
 * 1. name + start + finish
 * 2. name + start
 * 3. name + finish
 * 4. unique name
 *
 * If a match is ambiguous, we do NOT guess.
 * =========================================================
 */

function buildMppActivityMap(
  mppFile: MppDependencyFile,
  excelActivities: ImportedActivity[]
): {
  map: Map<string, ImportedActivity>;
  matched: number;
  unmatched: MppTaskRecord[];
  ambiguous: MppTaskRecord[];
} {
  /*
   * The MPP contains many repeated activity names such as
   * Reinforcement, Shuttering, Curing, etc.
   *
   * Do NOT treat a repeated name as ambiguous by itself.
   * Instead, match activities globally using:
   *
   *   1. name + exact start + exact finish
   *   2. name + start
   *   3. name + finish
   *   4. nearest dates within the same activity name
   *
   * The previous implementation rejected a match whenever more
   * than one Excel activity had the same name. That caused the
   * mapping to collapse from thousands of MPP endpoints to only
   * a few hundred imported dependencies.
   */

  function excelStart(activity: ImportedActivity): string {
    return dateKey(activity.startDate);
  }

  function excelFinish(activity: ImportedActivity): string {
    return dateKey(activity.finishDate);
  }

  function daysBetween(
    a: string,
    b: string
  ): number {
    if (!a || !b) {
      return 365000;
    }

    const da = new Date(`${a}T00:00:00Z`);
    const db = new Date(`${b}T00:00:00Z`);

    if (
      Number.isNaN(da.getTime()) ||
      Number.isNaN(db.getTime())
    ) {
      return 365000;
    }

    return Math.abs(
      Math.round(
        (da.getTime() - db.getTime()) /
          86400000
      )
    );
  }

  /*
   * Collect only the MPP tasks that are actually used by
   * predecessor/successor relationships.
   */
  const mppTasks = new Map<string, MppTaskRecord>();

  for (const dependency of mppFile.dependencies) {
    for (const task of [
      dependency.predecessor,
      dependency.successor,
    ]) {
      const key = getMppTaskMapKey(task);

      if (!mppTasks.has(key)) {
        mppTasks.set(key, task);
      }
    }
  }

  /*
   * Group Excel activities by normalized name.
   */
  const excelByName =
    new Map<string, ImportedActivity[]>();

  for (const activity of excelActivities) {
    const key = mppNameKey(activity.name);

    const existing = excelByName.get(key);

    if (existing) {
      existing.push(activity);
    } else {
      excelByName.set(key, [activity]);
    }
  }

  /*
   * Group MPP tasks by normalized name.
   */
  const mppByName =
    new Map<string, MppTaskRecord[]>();

  for (const task of mppTasks.values()) {
    const key = mppNameKey(task.name);

    const existing = mppByName.get(key);

    if (existing) {
      existing.push(task);
    } else {
      mppByName.set(key, [task]);
    }
  }

  /*
   * Sort groups deterministically.
   */
  for (const group of excelByName.values()) {
    group.sort((a, b) => {
      const startCompare =
        excelStart(a).localeCompare(
          excelStart(b)
        );

      if (startCompare !== 0) {
        return startCompare;
      }

      const finishCompare =
        excelFinish(a).localeCompare(
          excelFinish(b)
        );

      if (finishCompare !== 0) {
        return finishCompare;
      }

      return a.sourceId - b.sourceId;
    });
  }

  for (const group of mppByName.values()) {
    group.sort((a, b) => {
      const startCompare =
        mppDateKey(a.start).localeCompare(
          mppDateKey(b.start)
        );

      if (startCompare !== 0) {
        return startCompare;
      }

      const finishCompare =
        mppDateKey(a.finish).localeCompare(
          mppDateKey(b.finish)
        );

      if (finishCompare !== 0) {
        return finishCompare;
      }

      const aId =
        a.uniqueId ?? a.id ?? Number.MAX_SAFE_INTEGER;

      const bId =
        b.uniqueId ?? b.id ?? Number.MAX_SAFE_INTEGER;

      return aId - bId;
    });
  }

  const map =
    new Map<string, ImportedActivity>();

  const usedExcelIds =
    new Set<number>();

  const unmatched: MppTaskRecord[] = [];
  const ambiguous: MppTaskRecord[] = [];

  /*
   * ---------------------------------------------------------
   * PASS 1
   *
   * Exact name + start + finish.
   *
   * Only consume an Excel activity when there is exactly one
   * unused exact candidate.
   * ---------------------------------------------------------
   */

  for (const task of mppTasks.values()) {
    const nameKey = mppNameKey(task.name);
    const candidates =
      excelByName.get(nameKey) ?? [];

    const exactCandidates =
      candidates.filter(
        (activity) =>
          !usedExcelIds.has(activity.sourceId) &&
          excelStart(activity) ===
            mppDateKey(task.start) &&
          excelFinish(activity) ===
            mppDateKey(task.finish)
      );

    if (exactCandidates.length === 1) {
      const activity =
        exactCandidates[0];

      map.set(
        getMppTaskMapKey(task),
        activity
      );

      usedExcelIds.add(
        activity.sourceId
      );
    }
  }

  /*
   * ---------------------------------------------------------
   * PASS 2
   *
   * Remaining tasks are matched inside the same name group.
   * We use the nearest date pair rather than rejecting the
   * group as "ambiguous".
   *
   * This is especially important for repeated construction
   * activities.
   * ---------------------------------------------------------
   */

  for (const [nameKey, mppGroup] of mppByName) {
    const excelGroup =
      excelByName.get(nameKey) ?? [];

    if (excelGroup.length === 0) {
      for (const task of mppGroup) {
        if (
          !map.has(
            getMppTaskMapKey(task)
          )
        ) {
          unmatched.push(task);
        }
      }

      continue;
    }

    const remainingMpp =
      mppGroup.filter(
        (task) =>
          !map.has(
            getMppTaskMapKey(task)
          )
      );

    const remainingExcel =
      excelGroup.filter(
        (activity) =>
          !usedExcelIds.has(
            activity.sourceId
          )
      );

    /*
     * Greedy nearest-date matching is deterministic and works
     * well for the source schedule because repeated activities
     * are ordered by their planned dates.
     */
    for (const task of remainingMpp) {
      if (remainingExcel.length === 0) {
        unmatched.push(task);
        continue;
      }

      const taskStart =
        mppDateKey(task.start);

      const taskFinish =
        mppDateKey(task.finish);

      let bestIndex = -1;
      let bestScore = Number.POSITIVE_INFINITY;

      for (
        let index = 0;
        index < remainingExcel.length;
        index++
      ) {
        const activity =
          remainingExcel[index];

        const activityStart =
          excelStart(activity);

        const activityFinish =
          excelFinish(activity);

        /*
         * Start and finish are weighted equally.
         * A missing date receives a large penalty.
         */
        const startDistance =
          daysBetween(
            taskStart,
            activityStart
          );

        const finishDistance =
          daysBetween(
            taskFinish,
            activityFinish
          );

        let score =
          startDistance +
          finishDistance;

        /*
         * Strong bonuses for exact date matches.
         */
        if (
          taskStart &&
          activityStart &&
          taskStart === activityStart
        ) {
          score -= 100000;
        }

        if (
          taskFinish &&
          activityFinish &&
          taskFinish === activityFinish
        ) {
          score -= 100000;
        }

        /*
         * Prefer activities whose duration also lines up.
         */
        if (
          taskStart &&
          taskFinish &&
          activityStart &&
          activityFinish
        ) {
          const mppDuration =
            daysBetween(
              taskStart,
              taskFinish
            );

          const excelDuration =
            daysBetween(
              activityStart,
              activityFinish
            );

          score += Math.abs(
            mppDuration -
              excelDuration
          ) * 0.25;
        }

        if (score < bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      }

      if (bestIndex < 0) {
        unmatched.push(task);
        continue;
      }

      const activity =
        remainingExcel.splice(
          bestIndex,
          1
        )[0];

      map.set(
        getMppTaskMapKey(task),
        activity
      );

      usedExcelIds.add(
        activity.sourceId
      );
    }
  }

  /*
   * ---------------------------------------------------------
   * PASS 3
   *
   * A small final fallback for MPP dependency endpoints whose
   * names could not be matched through the normal grouping.
   *
   * We only accept a unique unused Excel name here.
   * ---------------------------------------------------------
   */

  for (const task of mppTasks.values()) {
    const key =
      getMppTaskMapKey(task);

    if (map.has(key)) {
      continue;
    }

    const candidates =
      excelActivities.filter(
        (activity) =>
          !usedExcelIds.has(
            activity.sourceId
          ) &&
          mppNameKey(activity.name) ===
            mppNameKey(task.name)
      );

    if (candidates.length === 1) {
      const activity =
        candidates[0];

      map.set(
        key,
        activity
      );

      usedExcelIds.add(
        activity.sourceId
      );
    } else if (candidates.length > 1) {
      /*
       * At this point there is genuinely no date information
       * capable of selecting one safely.
       */
      ambiguous.push(task);
    } else {
      unmatched.push(task);
    }
  }

  /*
   * Remove accidental duplicate diagnostic entries.
   */
  function uniqueTasks(
    tasks: MppTaskRecord[]
  ): MppTaskRecord[] {
    const seen =
      new Set<string>();

    const result: MppTaskRecord[] = [];

    for (const task of tasks) {
      const key =
        getMppTaskMapKey(task);

      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      result.push(task);
    }

    return result;
  }

  return {
    map,
    matched: map.size,
    unmatched: uniqueTasks(unmatched),
    ambiguous: uniqueTasks(ambiguous),
  };
}

/*
 * =========================================================
 * MAIN
 * =========================================================
 */

async function main() {
  console.log("");

  console.log(
    "=============================================="
  );

  console.log(
    "YULA SCHEDULER - CLEAN FULL EXCEL IMPORT"
  );

  console.log(
    "=============================================="
  );

  console.log("");

  console.log(
    "Reading:"
  );

  console.log(
    EXCEL_FILE
  );

  /*
   * ---------------------------------------------------------
   * LOAD EXCEL
   * ---------------------------------------------------------
   */

  const workbook =
    new ExcelJS.Workbook();

  await workbook.xlsx.readFile(
    EXCEL_FILE
  );

  const worksheet =
    workbook.worksheets[0];

  if (!worksheet) {
    throw new Error(
      "No worksheet found."
    );
  }

  console.log("");

  console.log(
    `Worksheet: ${worksheet.name}`
  );

  console.log(
    `Rows: ${worksheet.rowCount}`
  );

  console.log(
    `Columns: ${worksheet.columnCount}`
  );

  /*
   * ---------------------------------------------------------
   * % COMPLETE COLUMN
   * ---------------------------------------------------------
   */

  const percentColumnInfo =
    findColumnByHeader(
      worksheet,
      [
        "% Complete",
        "%Complete",
        "Percent Complete",
        "PercentComplete",
        "Percent Complete (%)",
        "% Complete (%)",
      ]
    );

  console.log("");

  if (
    percentColumnInfo
  ) {
    console.log(
      `✓ Real % Complete column detected: ${percentColumnInfo.column}`
    );

    console.log(
      `✓ Header row: ${percentColumnInfo.row}`
    );
  } else {
    console.log(
      "ℹ No numeric % Complete column exists in the source workbook."
    );

    console.log(
      "ℹ Imported activity progress will therefore start at 0%."
    );

    console.log(
      "ℹ Gantt bars will still be rendered from Start/Finish dates."
    );
  }

  /*
   * ---------------------------------------------------------
   * READ ACTIVITIES
   * ---------------------------------------------------------
   */

  const activitiesById =
    new Map<
      number,
      ImportedActivity
    >();

  let skippedRows = 0;
  let duplicateRows = 0;

  worksheet.eachRow(
    {
      includeEmpty: false,
    },
    (row) => {
      if (
        !isValidActivityRow(
          row
        )
      ) {
        skippedRows++;
        return;
      }

      const sourceId =
        Number(
          excelValueToString(
            row.getCell(1).value
          )
        );

      if (
        activitiesById.has(
          sourceId
        )
      ) {
        duplicateRows++;
        return;
      }

      const name =
        excelValueToString(
          row.getCell(2).value
        );

      const durationDays =
        parseDuration(
          row.getCell(7).value
        );

      const startDate =
        parseExcelDate(
          row.getCell(8).value
        );

      let finishDate =
        parseExcelDate(
          row.getCell(9).value
        );

      if (!finishDate) {
        finishDate =
          parseExcelDate(
            row.getCell(10).value
          );
      }

      const percentComplete =
        percentColumnInfo
          ? parsePercentComplete(
              row.getCell(
                percentColumnInfo.column
              ).value
            )
          : 0;

      const indent =
        getActivityIndent(
          row.getCell(2)
        );

      activitiesById.set(
        sourceId,
        {
          sourceId,
          rowNumber:
            row.number,
          name,
          indent,
          durationDays,
          startDate,
          finishDate,
          percentComplete,
          parentSourceId:
            null,
          activityType:
            "TASK",
        }
      );
    }
  );

  const activities =
    Array.from(
      activitiesById.values()
    ).sort(
      (a, b) =>
        a.sourceId -
        b.sourceId
    );

  console.log("");

  console.log(
    `Unique activities found: ${activities.length}`
  );

  console.log(
    `PDF/header/footer rows skipped: ${skippedRows}`
  );

  console.log(
    `Duplicate activity rows skipped: ${duplicateRows}`
  );

  if (
    activities.length !==
    EXPECTED_ACTIVITY_COUNT
  ) {
    throw new Error(
      `Expected ${EXPECTED_ACTIVITY_COUNT} real activities, found ${activities.length}. Import stopped to protect the database.`
    );
  }

  console.log(
    `✓ ${EXPECTED_ACTIVITY_COUNT} unique activities verified.`
  );

  /*
   * ---------------------------------------------------------
   * PROGRESS VALIDATION
   * ---------------------------------------------------------
   */

  const activitiesWithProgress =
    activities.filter(
      (activity) =>
        activity.percentComplete >
        0
    );

  const completedActivities =
    activities.filter(
      (activity) =>
        activity.percentComplete >=
        100
    );

  const averageProgress =
    activities.length > 0
      ? activities.reduce(
          (
            total,
            activity
          ) =>
            total +
            activity.percentComplete,
          0
        ) /
        activities.length
      : 0;

  console.log("");

  console.log(
    "Progress validation:"
  );

  console.log(
    `  Activities > 0%:  ${activitiesWithProgress.length}`
  );

  console.log(
    `  Activities = 100%: ${completedActivities.length}`
  );

  console.log(
    `  Average progress:   ${averageProgress.toFixed(2)}%`
  );

  console.log("");

  console.log(
    "Progress preview:"
  );

  for (
    const activity of
      activities.slice(0, 20)
  ) {
    console.log(
      `${activity.sourceId
        .toString()
        .padStart(4, " ")} | ${activity.percentComplete
        .toString()
        .padStart(3, " ")}% | ${activity.name}`
    );
  }

  /*
   * ---------------------------------------------------------
   * BUILD HIERARCHY
   * ---------------------------------------------------------
   */

  console.log("");

  console.log(
    "Building activity hierarchy..."
  );

  const stack: {
    indent: number;
    sourceId: number;
  }[] = [];

  for (
    const activity of
      activities
  ) {
    while (
      stack.length > 0 &&
      stack[
        stack.length - 1
      ].indent >=
        activity.indent
    ) {
      stack.pop();
    }

    if (
      stack.length > 0
    ) {
      activity.parentSourceId =
        stack[
          stack.length - 1
        ].sourceId;
    }

    stack.push({
      indent:
        activity.indent,
      sourceId:
        activity.sourceId,
    });
  }

  /*
   * ---------------------------------------------------------
   * SUMMARY ACTIVITIES
   * ---------------------------------------------------------
   */

  const parentIds =
    new Set<number>();

  for (
    const activity of
      activities
  ) {
    if (
      activity.parentSourceId !==
      null
    ) {
      parentIds.add(
        activity.parentSourceId
      );
    }
  }

  for (
    const activity of
      activities
  ) {
    activity.activityType =
      parentIds.has(
        activity.sourceId
      )
        ? "SUMMARY"
        : "TASK";
  }

  const roots =
    activities.filter(
      (activity) =>
        activity.parentSourceId ===
        null
    );

  const summaries =
    activities.filter(
      (activity) =>
        activity.activityType ===
        "SUMMARY"
    );

  const tasks =
    activities.filter(
      (activity) =>
        activity.activityType ===
        "TASK"
    );

  console.log("");

  console.log(
    "Hierarchy:"
  );

  console.log(
    `  Root activities:    ${roots.length}`
  );

  console.log(
    `  Summary activities: ${summaries.length}`
  );

  console.log(
    `  Task activities:    ${tasks.length}`
  );

  console.log(
    `  Total activities:   ${activities.length}`
  );

  /*
   * ---------------------------------------------------------
   * CLEAR DATABASE
   * ---------------------------------------------------------
   */

  console.log("");

  console.log(
    "Clearing existing scheduler data..."
  );

  await prisma.activityDependency.deleteMany();
  await prisma.activityComment.deleteMany();
  await prisma.activityReference.deleteMany();
  await prisma.activityResource.deleteMany();
  await prisma.activityVersion.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.scheduleVersion.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.project.deleteMany();

  /*
   * ---------------------------------------------------------
   * PROJECT
   * ---------------------------------------------------------
   */

  console.log(
    "Creating project..."
  );

  const project =
    await prisma.project.create({
      data: {
        name:
          "895399-Yula Globus - Neo",
      },
    });

  /*
   * ---------------------------------------------------------
   * SCHEDULE
   * ---------------------------------------------------------
   */

  console.log(
    "Creating schedule..."
  );

  const schedule =
    await prisma.schedule.create({
      data: {
        id:
          SCHEDULE_ID,

        projectId:
          project.id,

        name:
          "Yula Globus Neo - L4 - Construction Schedule - Baseline - R0",

        currentVersion:
          1,
      },
    });

  /*
   * ---------------------------------------------------------
   * VERSION
   * ---------------------------------------------------------
   */

  console.log(
    "Creating schedule version..."
  );

  const version =
    await prisma.scheduleVersion.create({
      data: {
        id:
          VERSION_ID,

        scheduleId:
          schedule.id,

        version: 1,
      },
    });

  /*
   * ---------------------------------------------------------
   * CREATE ACTIVITIES
   * ---------------------------------------------------------
   */

  console.log("");

  console.log(
    `Creating ${EXPECTED_ACTIVITY_COUNT} activities...`
  );

  let created = 0;

  for (
    let offset = 0;
    offset <
    activities.length;
    offset += BATCH_SIZE
  ) {
    const batch =
      activities.slice(
        offset,
        offset +
          BATCH_SIZE
      );

    await prisma.activity.createMany({
      data: batch.map(
        (activity) => ({
          id:
            activityUuid(
              schedule.id,
              activity.sourceId
            ),

          scheduleId:
            schedule.id,

          parentId:
            activity.parentSourceId !==
            null
              ? activityUuid(
                  schedule.id,
                  activity.parentSourceId
                )
              : null,

          rowNumber:
            activity.rowNumber,

          activityId:
            String(
              activity.sourceId
            ),

          name:
            activity.name,

          activityType:
            activity.activityType,

          plannedStart:
            activity.startDate,

          plannedFinish:
            activity.finishDate,

          actualStart:
            null,

          actualFinish:
            null,

          startDate:
            activity.startDate,

          finishDate:
            activity.finishDate,

          durationDays:
            activity.durationDays,

          remainingDurationDays:
            activity.durationDays,

          percentComplete:
            activity.percentComplete,

          isCritical:
            false,
        })
      ),
    });

    created +=
      batch.length;

    console.log(
      `Activities: ${created} / ${activities.length}`
    );
  }

  /*
   * ---------------------------------------------------------
   * BASELINE VERSIONS
   * ---------------------------------------------------------
   */

  console.log("");

  console.log(
    "Creating baseline versions..."
  );

  let versionCount = 0;

  for (
    let offset = 0;
    offset <
    activities.length;
    offset += BATCH_SIZE
  ) {
    const batch =
      activities.slice(
        offset,
        offset +
          BATCH_SIZE
      );

    await prisma.activityVersion.createMany({
      data: batch.map(
        (activity) => ({
          activityId:
            activityUuid(
              schedule.id,
              activity.sourceId
            ),

          versionId:
            version.id,

          startDate:
            activity.startDate,

          finishDate:
            activity.finishDate,

          percentComplete:
            activity.percentComplete,

          durationDays:
            activity.durationDays,
        })
      ),
    });

    versionCount +=
      batch.length;

    console.log(
      `Versions: ${versionCount} / ${activities.length}`
    );
  }

  /*
   * ---------------------------------------------------------
   * MPP PREDECESSOR / SUCCESSOR IMPORT
   * ---------------------------------------------------------
   */

  console.log("");

  console.log(
    "Importing MPP predecessor/successor relationships..."
  );

  const mppDependencyFile =
    readMppDependencyFile();

  console.log(
    `MPP tasks referenced by dependencies: ${mppDependencyFile.taskCount}`
  );

  console.log(
    `MPP dependencies available: ${mppDependencyFile.dependencyCount}`
  );

  const mppMapping =
    buildMppActivityMap(
      mppDependencyFile,
      activities
    );

  console.log("");

  console.log(
    "MPP → scheduler activity mapping:"
  );

  console.log(
    `  MPP dependency tasks matched:   ${mppMapping.matched}`
  );

  console.log(
    `  MPP dependency tasks unmatched: ${mppMapping.unmatched.length}`
  );

  console.log(
    `  MPP dependency tasks ambiguous: ${mppMapping.ambiguous.length}`
  );

  /*
   * ---------------------------------------------------------
   * BUILD DATABASE DEPENDENCIES
   * ---------------------------------------------------------
   */

  const dependencyRows: {
    predecessorId: string;
    successorId: string;
    dependencyType:
      | "FS"
      | "SS"
      | "FF"
      | "SF";
    lagDays: number;
  }[] = [];

  const dependencySeen =
    new Set<string>();

  let unmatchedDependencies =
    0;

  let selfDependencies =
    0;

  let invalidDependencyTypes =
    0;

  for (
    const dependency of
      mppDependencyFile.dependencies
  ) {
    const predecessorActivity =
      mppMapping.map.get(
        getMppTaskMapKey(
          dependency.predecessor
        )
      );

    const successorActivity =
      mppMapping.map.get(
        getMppTaskMapKey(
          dependency.successor
        )
      );

    if (
      !predecessorActivity ||
      !successorActivity
    ) {
      unmatchedDependencies++;
      continue;
    }

    const predecessorId =
      activityUuid(
        schedule.id,
        predecessorActivity.sourceId
      );

    const successorId =
      activityUuid(
        schedule.id,
        successorActivity.sourceId
      );

    /*
     * NEVER create:
     *
     * Activity A -> Activity A
     */

    if (
      predecessorId ===
      successorId
    ) {
      selfDependencies++;
      continue;
    }

    const rawType =
      String(
        dependency.dependencyType ??
          "FS"
      ).toUpperCase();

    if (
      rawType !== "FS" &&
      rawType !== "SS" &&
      rawType !== "FF" &&
      rawType !== "SF"
    ) {
      invalidDependencyTypes++;
      continue;
    }

    const dependencyType =
      rawType as
        | "FS"
        | "SS"
        | "FF"
        | "SF";

    const lagDays =
      Number.isFinite(
        Number(
          dependency.lagDays
        )
      )
        ? Number(
            dependency.lagDays
          )
        : 0;

    const uniqueKey =
      [
        predecessorId,
        successorId,
        dependencyType,
        lagDays,
      ].join("|");

    if (
      dependencySeen.has(
        uniqueKey
      )
    ) {
      continue;
    }

    dependencySeen.add(
      uniqueKey
    );

    dependencyRows.push({
      predecessorId,
      successorId,
      dependencyType,
      lagDays,
    });
  }

  console.log("");

  console.log(
    "Dependency mapping:"
  );

  console.log(
    `  MPP dependencies:              ${mppDependencyFile.dependencies.length}`
  );

  console.log(
    `  Ready to import:                ${dependencyRows.length}`
  );

  console.log(
    `  Unmatched endpoints:            ${unmatchedDependencies}`
  );

  console.log(
    `  Self dependencies skipped:      ${selfDependencies}`
  );

  console.log(
    `  Invalid dependency types:       ${invalidDependencyTypes}`
  );

  /*
   * ---------------------------------------------------------
   * DEPENDENCY TYPE COUNTS
   * ---------------------------------------------------------
   */

  const dependencyTypeCounts = {
    FS: 0,
    SS: 0,
    FF: 0,
    SF: 0,
  };

  for (
    const row of
      dependencyRows
  ) {
    dependencyTypeCounts[
      row.dependencyType
    ]++;
  }

  console.log("");

  console.log(
    "Dependency types to import:"
  );

  console.log(
    `  FS: ${dependencyTypeCounts.FS}`
  );

  console.log(
    `  SS: ${dependencyTypeCounts.SS}`
  );

  console.log(
    `  FF: ${dependencyTypeCounts.FF}`
  );

  console.log(
    `  SF: ${dependencyTypeCounts.SF}`
  );

  if (
    dependencyRows.length ===
      0 &&
    mppDependencyFile
      .dependencies
      .length > 0
  ) {
    throw new Error(
      "MPP dependency import produced zero database relationships. Refusing to continue."
    );
  }

  /*
   * ---------------------------------------------------------
   * CREATE DEPENDENCIES
   * ---------------------------------------------------------
   */

  let dependenciesCreated =
    0;

  for (
    let offset = 0;
    offset <
    dependencyRows.length;
    offset += BATCH_SIZE
  ) {
    const batch =
      dependencyRows.slice(
        offset,
        offset +
          BATCH_SIZE
      );

    await prisma.activityDependency.createMany(
      {
        data: batch,
        skipDuplicates: true,
      }
    );

    dependenciesCreated +=
      batch.length;

    console.log(
      `Dependencies: ${Math.min(
        dependenciesCreated,
        dependencyRows.length
      )} / ${dependencyRows.length}`
    );
  }

  /*
   * ---------------------------------------------------------
   * VERIFY DEPENDENCIES
   * ---------------------------------------------------------
   */

  const databaseDependencyCount =
    await prisma.activityDependency.count(
      {
        where: {
          predecessor: {
            scheduleId:
              schedule.id,
          },
        },
      }
    );

  const databaseFsCount =
    await prisma.activityDependency.count(
      {
        where: {
          dependencyType:
            "FS",
          predecessor: {
            scheduleId:
              schedule.id,
          },
        },
      }
    );

  const databaseSsCount =
    await prisma.activityDependency.count(
      {
        where: {
          dependencyType:
            "SS",
          predecessor: {
            scheduleId:
              schedule.id,
          },
        },
      }
    );

  const databaseFfCount =
    await prisma.activityDependency.count(
      {
        where: {
          dependencyType:
            "FF",
          predecessor: {
            scheduleId:
              schedule.id,
          },
        },
      }
    );

  const databaseSfCount =
    await prisma.activityDependency.count(
      {
        where: {
          dependencyType:
            "SF",
          predecessor: {
            scheduleId:
              schedule.id,
          },
        },
      }
    );

  console.log("");

  console.log(
    "Dependency database verification:"
  );

  console.log(
    `  Database dependencies: ${databaseDependencyCount}`
  );

  console.log(
    `  FS: ${databaseFsCount}`
  );

  console.log(
    `  SS: ${databaseSsCount}`
  );

  console.log(
    `  FF: ${databaseFfCount}`
  );

  console.log(
    `  SF: ${databaseSfCount}`
  );

  /*
   * ---------------------------------------------------------
   * FINAL DATABASE VALIDATION
   * ---------------------------------------------------------
   */

  const databaseCount =
    await prisma.activity.count(
      {
        where: {
          scheduleId:
            schedule.id,
        },
      }
    );

  const rootCount =
    await prisma.activity.count(
      {
        where: {
          scheduleId:
            schedule.id,

          parentId:
            null,
        },
      }
    );

  const summaryCount =
    await prisma.activity.count(
      {
        where: {
          scheduleId:
            schedule.id,

          activityType:
            "SUMMARY",
        },
      }
    );

  const taskCount =
    await prisma.activity.count(
      {
        where: {
          scheduleId:
            schedule.id,

          activityType:
            "TASK",
        },
      }
    );

  const databaseActivitiesWithProgress =
    await prisma.activity.count(
      {
        where: {
          scheduleId:
            schedule.id,

          percentComplete: {
            gt: 0,
          },
        },
      }
    );

  const databaseCompletedActivities =
    await prisma.activity.count(
      {
        where: {
          scheduleId:
            schedule.id,

          percentComplete: {
            gte: 100,
          },
        },
      }
    );

  /*
   * ---------------------------------------------------------
   * VERIFY KNOWN ACTIVITIES
   * ---------------------------------------------------------
   */

  const verificationRows =
    await prisma.activity.findMany(
      {
        where: {
          scheduleId:
            schedule.id,

          activityId: {
            in: [
              "1",
              "2",
              "3",
              "4",
              "5",
              "215",
              "216",
              "217",
              "218",
              "219",
              "220",
              "221",
              "222",
              "223",
              "224",
            ],
          },
        },

        orderBy: {
          rowNumber:
            "asc",
        },

        select: {
          rowNumber:
            true,
          activityId:
            true,
          name:
            true,
          activityType:
            true,
          percentComplete:
            true,
          parentId:
            true,
          startDate:
            true,
          finishDate:
            true,
        },
      }
    );

  console.log("");

  console.log(
    "Database verification:"
  );

  for (
    const activity of
      verificationRows
  ) {
    console.log(
      `${String(
        activity.activityId ??
          ""
      ).padStart(
        4,
        " "
      )} | ${activity.percentComplete
        .toString()
        .padStart(
          3,
          " "
        )}% | ${activity.activityType.padEnd(
        8
      )} | ${activity.name}`
    );
  }

  /*
   * ---------------------------------------------------------
   * FINAL REPORT
   * ---------------------------------------------------------
   */

  console.log("");

  console.log(
    "=============================================="
  );

  console.log(
    "IMPORT COMPLETE"
  );

  console.log(
    "=============================================="
  );

  console.log(
    `Excel activities:             ${activities.length}`
  );

  console.log(
    `Database activities:          ${databaseCount}`
  );

  console.log(
    `Root activities:              ${rootCount}`
  );

  console.log(
    `Summary activities:           ${summaryCount}`
  );

  console.log(
    `Task activities:              ${taskCount}`
  );

  console.log(
    `Baseline versions:            ${versionCount}`
  );

  console.log(
    `MPP dependencies imported:     ${databaseDependencyCount}`
  );

  console.log(
    `MPP dependencies unmatched:    ${unmatchedDependencies}`
  );

  console.log(
    `Excel activities > 0%:        ${activitiesWithProgress.length}`
  );

  console.log(
    `Database activities > 0%:     ${databaseActivitiesWithProgress}`
  );

  console.log(
    `Excel activities = 100%:      ${completedActivities.length}`
  );

  console.log(
    `Database activities = 100%:   ${databaseCompletedActivities}`
  );

  console.log(
    "=============================================="
  );

  /*
   * ---------------------------------------------------------
   * HARD VALIDATIONS
   * ---------------------------------------------------------
   */

  if (
    databaseCount !==
    EXPECTED_ACTIVITY_COUNT
  ) {
    throw new Error(
      `Database validation failed. Expected ${EXPECTED_ACTIVITY_COUNT}, found ${databaseCount}.`
    );
  }

  if (
    summaryCount ===
    0
  ) {
    throw new Error(
      "Hierarchy validation failed. No SUMMARY activities were created."
    );
  }

  if (
    rootCount ===
    EXPECTED_ACTIVITY_COUNT
  ) {
    throw new Error(
      "Hierarchy validation failed. Every activity is still a root."
    );
  }

  if (
    percentColumnInfo &&
    activitiesWithProgress.length >
      0 &&
    databaseActivitiesWithProgress ===
      0
  ) {
    throw new Error(
      "Progress validation failed. Excel contains progress values but PostgreSQL contains none."
    );
  }

  if (
    percentColumnInfo &&
    databaseActivitiesWithProgress !==
      activitiesWithProgress.length
  ) {
    throw new Error(
      `Progress validation failed. Excel has ${activitiesWithProgress.length} activities with progress, but database has ${databaseActivitiesWithProgress}.`
    );
  }

  if (
    databaseDependencyCount !==
    dependencyRows.length
  ) {
    throw new Error(
      `Dependency validation failed. Expected ${dependencyRows.length}, found ${databaseDependencyCount}.`
    );
  }

  console.log("");

  console.log(
    `✓ ${EXPECTED_ACTIVITY_COUNT} activities imported.`
  );

  console.log(
    "✓ PDF header/footer artifacts ignored."
  );

  console.log(
    "✓ Parent/child hierarchy created."
  );

  console.log(
    "✓ Summary activities created."
  );

  console.log(
    "✓ Start/finish/duration data stored."
  );

  if (
    percentColumnInfo
  ) {
    console.log(
      "✓ Real Excel progress values stored."
    );
  } else {
    console.log(
      "✓ No progress values fabricated because the source contains no numeric % Complete column."
    );
  }

  console.log(
    "✓ Baseline versions created."
  );

  console.log(
    `✓ ${databaseDependencyCount} MPP predecessor/successor relationships imported.`
  );

  console.log(
    "✓ FS / SS / FF / SF dependency types preserved."
  );

  console.log(
    "✓ Dependency lag values preserved."
  );

  console.log("");

  console.log(
    `Schedule ID: ${schedule.id}`
  );

  console.log("");
}

/*
 * =========================================================
 * RUN
 * =========================================================
 */

main()
  .catch((error) => {
    console.error("");

    console.error(
      "=============================================="
    );

    console.error(
      "SEED FAILED"
    );

    console.error(
      "=============================================="
    );

    console.error(error);

    process.exit(1);
  })
  .finally(
    async () => {
      await prisma.$disconnect();
    }
  );