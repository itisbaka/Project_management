import fs from "fs";
import AdmZip from "adm-zip";

const workbookPath =
  "./data/Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx";

console.log("");
console.log("==============================================");
console.log("XLSX INTERNAL STRUCTURE INSPECTION");
console.log("==============================================");

if (!fs.existsSync(workbookPath)) {
  console.error("");
  console.error("Workbook not found:");
  console.error(workbookPath);
  console.error("");
  process.exit(1);
}

const zip = new AdmZip(workbookPath);
const entries = zip.getEntries();

console.log("");
console.log(`Total ZIP entries: ${entries.length}`);

console.log("");
console.log("==============================================");
console.log("IMPORTANT XLSX FILES");
console.log("==============================================");

const interestingPatterns = [
  "drawing",
  "worksheet",
  "conditional",
  "vml",
  "image",
  "media",
  "chart",
  "comments",
  "table",
  "styles",
  "workbook",
  "rels",
];

const interestingFiles = entries
  .map((entry) => entry.entryName)
  .filter((name) => {
    const lower = name.toLowerCase();

    return interestingPatterns.some((pattern) =>
      lower.includes(pattern)
    );
  });

for (const name of interestingFiles) {
  console.log(name);
}

console.log("");
console.log("==============================================");
console.log("SEARCHING XML FOR GANTT / PROGRESS TERMS");
console.log("==============================================");

const searchTerms = [
  "Deadline Progress",
  "Manual Progress",
  "critical",
  "Progress",
  "Deadline",
  "Task Split",
  "Milestone",
  "Manual Summary",
  "drawing",
  "conditionalFormatting",
  "shape",
  "picture",
  "vml",
];

for (const entry of entries) {
  if (entry.isDirectory) {
    continue;
  }

  const name = entry.entryName;

  if (
    !name.endsWith(".xml") &&
    !name.endsWith(".rels")
  ) {
    continue;
  }

  let text: string;

  try {
    text = entry.getData().toString("utf8");
  } catch {
    continue;
  }

  const matchedTerms = searchTerms.filter((term) =>
    text.toLowerCase().includes(term.toLowerCase())
  );

  if (matchedTerms.length === 0) {
    continue;
  }

  console.log("");
  console.log("----------------------------------------------");
  console.log(name);
  console.log("----------------------------------------------");

  console.log(
    "Matched:",
    matchedTerms.join(", ")
  );

  for (const term of matchedTerms) {
    const lower = text.toLowerCase();
    const index = lower.indexOf(term.toLowerCase());

    if (index === -1) {
      continue;
    }

    const start = Math.max(0, index - 500);
    const end = Math.min(
      text.length,
      index + term.length + 1000
    );

    console.log("");
    console.log(`>>> ${term}`);
    console.log(
      text.substring(start, end)
    );
  }
}

console.log("");
console.log("==============================================");
console.log("MEDIA FILES");
console.log("==============================================");

for (const entry of entries) {
  if (entry.entryName.startsWith("xl/media/")) {
    console.log(
      `${entry.entryName} (${entry.header.size} bytes)`
    );
  }
}

console.log("");
console.log("==============================================");
console.log("DRAWING FILES");
console.log("==============================================");

for (const entry of entries) {
  if (
    entry.entryName.toLowerCase().includes("drawing")
  ) {
    console.log(entry.entryName);
  }
}

console.log("");
console.log("==============================================");
console.log("INSPECTION COMPLETE");
console.log("==============================================");