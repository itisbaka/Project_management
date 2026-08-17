import fs from "fs";
import path from "path";

interface MppTask {
  id: number | null;
  uniqueId: number | null;
  name: string | null;
  start: string | null;
  finish: string | null;
  outlineNumber: string | null;
  wbs: string | null;
  outlineLevel: number | null;
}

interface MppDependency {
  predecessor: MppTask;
  successor: MppTask;
  dependencyType: string;
  lagDays: number;
}

interface MppFile {
  source: string;
  taskCount: number;
  dependencyCount: number;
  dependencies: MppDependency[];
}

const FILE = path.join(
  process.cwd(),
  "data",
  "mpp-dependencies.json"
);

function taskKey(task: MppTask): string {
  if (task.uniqueId !== null) {
    return `UID:${task.uniqueId}`;
  }

  if (task.id !== null) {
    return `ID:${task.id}`;
  }

  return `${task.name}|${task.start}|${task.finish}`;
}

function clean(value: unknown): string {
  if (
    value === null ||
    value === undefined
  ) {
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
  console.log(
    "=============================================="
  );
  console.log(
    "MPP WBS / HIERARCHY INSPECTION"
  );
  console.log(
    "=============================================="
  );
  console.log("");

  console.log("Reading:");
  console.log(FILE);
  console.log("");

  if (!fs.existsSync(FILE)) {
    throw new Error(
      `File not found:\n${FILE}\n\nRun the MPP extraction script first.`
    );
  }

  const raw =
    fs.readFileSync(
      FILE,
      "utf8"
    );

  const data =
    JSON.parse(
      raw
    ) as MppFile;

  console.log(
    `MPP source: ${data.source}`
  );

  console.log(
    `Tasks: ${data.taskCount}`
  );

  console.log(
    `Dependencies: ${data.dependencyCount}`
  );

  /*
   * ---------------------------------------------------------
   * COLLECT UNIQUE TASKS
   * ---------------------------------------------------------
   */

  const tasks =
    new Map<string, MppTask>();

  for (
    const dependency of
      data.dependencies
  ) {
    for (
      const task of [
        dependency.predecessor,
        dependency.successor,
      ]
    ) {
      const key =
        taskKey(task);

      if (
        !tasks.has(key)
      ) {
        tasks.set(
          key,
          task
        );
      }
    }
  }

  console.log("");
  console.log(
    `Unique dependency tasks: ${tasks.size}`
  );

  /*
   * ---------------------------------------------------------
   * WBS COUNTS
   * ---------------------------------------------------------
   */

  const withWbs =
    [...tasks.values()].filter(
      (task) =>
        clean(task.wbs)
          .length > 0
    );

  const withOutline =
    [...tasks.values()].filter(
      (task) =>
        clean(
          task.outlineNumber
        ).length > 0
    );

  const withLevel =
    [...tasks.values()].filter(
      (task) =>
        task.outlineLevel !==
        null
    );

  console.log("");
  console.log(
    "WBS INFORMATION"
  );
  console.log(
    "----------------------------------------------"
  );

  console.log(
    `Tasks with WBS:           ${withWbs.length}`
  );

  console.log(
    `Tasks with OutlineNumber: ${withOutline.length}`
  );

  console.log(
    `Tasks with OutlineLevel:  ${withLevel.length}`
  );

  /*
   * ---------------------------------------------------------
   * SAMPLE TASKS
   * ---------------------------------------------------------
   */

  console.log("");
  console.log(
    "FIRST 100 MPP TASKS REFERENCED BY DEPENDENCIES"
  );
  console.log(
    "----------------------------------------------"
  );

  const sorted =
    [...tasks.values()].sort(
      (a, b) => {
        const ao =
          a.outlineNumber ??
          "";

        const bo =
          b.outlineNumber ??
          "";

        return ao.localeCompare(
          bo,
          undefined,
          {
            numeric: true,
          }
        );
      }
    );

  for (
    const [index, task] of
      sorted
        .slice(0, 100)
        .entries()
  ) {
    console.log(
      `${String(
        index + 1
      ).padStart(3, " ")} | ` +
      `ID=${String(
        task.id ?? ""
      ).padEnd(6, " ")} | ` +
      `UID=${String(
        task.uniqueId ?? ""
      ).padEnd(6, " ")} | ` +
      `WBS=${clean(
        task.wbs
      ).padEnd(18, " ")} | ` +
      `OUTLINE=${clean(
        task.outlineNumber
      ).padEnd(14, " ")} | ` +
      `LEVEL=${String(
        task.outlineLevel ?? ""
      ).padEnd(3, " ")} | ` +
      `${clean(task.name)}`
    );
  }

  /*
   * ---------------------------------------------------------
   * IMPORTANT CHAIN
   *
   * Search for common construction activities.
   * ---------------------------------------------------------
   */

  const interesting =
    [
      "PCC",
      "Reinforcement",
      "Shuttering",
      "Concrete",
      "Curing",
      "Starter",
      "Back Filling",
    ];

  console.log("");
  console.log(
    "CONSTRUCTION ACTIVITY WBS SAMPLES"
  );
  console.log(
    "----------------------------------------------"
  );

  for (
    const keyword of
      interesting
  ) {
    const matches =
      [...tasks.values()]
        .filter(
          (task) =>
            clean(
              task.name
            )
              .toLowerCase()
              .includes(
                keyword.toLowerCase()
              )
        )
        .slice(0, 20);

    if (
      matches.length === 0
    ) {
      continue;
    }

    console.log("");
    console.log(
      `### ${keyword}`
    );

    for (
      const task of matches
    ) {
      console.log(
        `ID=${task.id} | ` +
        `UID=${task.uniqueId} | ` +
        `WBS=${clean(task.wbs)} | ` +
        `Outline=${clean(
          task.outlineNumber
        )} | ` +
        `Level=${task.outlineLevel} | ` +
        `${clean(task.name)}`
      );
    }
  }

  /*
   * ---------------------------------------------------------
   * DEPENDENCY CHAINS
   *
   * Print actual MPP relationships so we can compare
   * them with the Excel scheduler.
   * ---------------------------------------------------------
   */

  console.log("");
  console.log(
    "FIRST 50 MPP DEPENDENCY CHAINS"
  );
  console.log(
    "----------------------------------------------"
  );

  for (
    const [
      index,
      dependency,
    ] of data.dependencies
      .slice(0, 50)
      .entries()
  ) {
    const p =
      dependency.predecessor;

    const s =
      dependency.successor;

    console.log(
      `${String(
        index + 1
      ).padStart(3, " ")}. ` +
      `[${clean(
        p.outlineNumber
      )}] ${clean(
        p.name
      )} ` +
      `--${dependency.dependencyType}--> ` +
      `[${clean(
        s.outlineNumber
      )}] ${clean(
        s.name
      )}`
    );
  }

  /*
   * ---------------------------------------------------------
   * DUPLICATE NAME ANALYSIS
   * ---------------------------------------------------------
   */

  const nameGroups =
    new Map<
      string,
      MppTask[]
    >();

  for (
    const task of
      tasks.values()
  ) {
    const name =
      clean(
        task.name
      ).toLowerCase();

    if (!name) {
      continue;
    }

    const existing =
      nameGroups.get(
        name
      );

    if (existing) {
      existing.push(
        task
      );
    } else {
      nameGroups.set(
        name,
        [task]
      );
    }
  }

  const duplicateGroups =
    [...nameGroups.entries()]
      .filter(
        ([, group]) =>
          group.length > 1
      )
      .sort(
        (a, b) =>
          b[1].length -
          a[1].length
      );

  console.log("");
  console.log(
    "MOST REPEATED MPP ACTIVITY NAMES"
  );
  console.log(
    "----------------------------------------------"
  );

  for (
    const [
      name,
      group,
    ] of duplicateGroups.slice(
      0,
      30
    )
  ) {
    console.log(
      `"${name}" -> ${group.length} occurrences`
    );

    for (
      const task of
        group.slice(0, 10)
    ) {
      console.log(
        `   ID=${task.id} ` +
        `UID=${task.uniqueId} ` +
        `WBS=${clean(task.wbs)} ` +
        `Outline=${clean(
          task.outlineNumber
        )} ` +
        `Level=${task.outlineLevel}`
      );
    }
  }

  console.log("");
  console.log(
    "=============================================="
  );
  console.log(
    "INSPECTION COMPLETE"
  );
  console.log(
    "=============================================="
  );
  console.log("");
}

try {
  main();
} catch (error) {
  console.error("");
  console.error(
    "Inspection failed:"
  );
  console.error(error);
  console.error("");
  process.exit(1);
}