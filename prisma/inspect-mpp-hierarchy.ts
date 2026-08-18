import fs from "fs";
import path from "path";

const FILE = path.join(
  process.cwd(),
  "data",
  "mpp-dependencies.json"
);

function clean(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value)
    .replace(/\r/g, "")
    .replace(/\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function main() {
  console.log("");
  console.log("==============================================");
  console.log("MPP HIERARCHY ANALYSIS");
  console.log("==============================================");
  console.log("");

  if (!fs.existsSync(FILE)) {
    throw new Error(`File not found:\n${FILE}`);
  }

  const data = JSON.parse(
    fs.readFileSync(FILE, "utf8")
  );

  const tasks = new Map<string, any>();

  for (const dep of data.dependencies ?? []) {
    for (const task of [
      dep.predecessor,
      dep.successor,
    ]) {
      const uid =
        task.uniqueId ??
        task.id ??
        `${task.name}|${task.outlineNumber}`;

      if (!tasks.has(String(uid))) {
        tasks.set(String(uid), task);
      }
    }
  }

  const sorted = [...tasks.values()].sort(
    (a, b) =>
      String(a.outlineNumber ?? "").localeCompare(
        String(b.outlineNumber ?? ""),
        undefined,
        { numeric: true }
      )
  );

  console.log(`Tasks found: ${sorted.length}`);
  console.log("");

  /*
   * Show hierarchy using indentation from OutlineLevel
   */

  console.log("MPP HIERARCHY");
  console.log("----------------------------------------------");

  for (const task of sorted) {
    const level =
      Number(task.outlineLevel ?? 0);

    const indent =
      "  ".repeat(Math.max(0, level - 1));

    console.log(
      `${indent}${clean(task.outlineNumber)} | ` +
      `ID=${task.id ?? ""} | ` +
      `UID=${task.uniqueId ?? ""} | ` +
      `Level=${level} | ` +
      `${clean(task.name)}`
    );
  }

  /*
   * Level statistics
   */

  const levelCounts =
    new Map<number, number>();

  for (const task of sorted) {
    const level =
      Number(task.outlineLevel ?? 0);

    levelCounts.set(
      level,
      (levelCounts.get(level) ?? 0) + 1
    );
  }

  console.log("");
  console.log("OUTLINE LEVEL COUNTS");
  console.log("----------------------------------------------");

  for (
    const [level, count] of
      [...levelCounts.entries()].sort(
        (a, b) => a[0] - b[0]
      )
  ) {
    console.log(
      `Level ${level}: ${count}`
    );
  }

  /*
   * WBS prefix analysis
   */

  console.log("");
  console.log("WBS PREFIX ANALYSIS");
  console.log("----------------------------------------------");

  const prefixes =
    new Map<string, Set<string>>();

  for (const task of sorted) {
    const wbs =
      clean(task.wbs);

    if (!wbs) {
      continue;
    }

    const parts =
      wbs.split(".");

    for (let i = 1; i <= parts.length; i++) {
      const prefix =
        parts.slice(0, i).join(".");

      if (!prefixes.has(prefix)) {
        prefixes.set(
          prefix,
          new Set()
        );
      }

      prefixes
        .get(prefix)!
        .add(String(task.uniqueId));
    }
  }

  for (
    const [prefix, descendants] of
      [...prefixes.entries()].sort(
        (a, b) =>
          a[0].localeCompare(
            b[0],
            undefined,
            { numeric: true }
          )
      )
  ) {
    console.log(
      `${prefix.padEnd(25)} descendants=${descendants.size}`
    );
  }

  console.log("");
  console.log("==============================================");
  console.log("ANALYSIS COMPLETE");
  console.log("==============================================");
  console.log("");
}

try {
  main();
} catch (error) {
  console.error("");
  console.error("Analysis failed:");
  console.error(error);
  process.exit(1);
}