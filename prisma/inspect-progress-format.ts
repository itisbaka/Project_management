import "dotenv/config";
import path from "path";
import ExcelJS from "exceljs";

const EXCEL_FILE = path.join(
  process.cwd(),
  "data",
  "Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
);

function valueToText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (typeof value === "object" && value !== null) {
    const obj = value as Record<string, unknown>;

    if ("result" in obj) {
      return valueToText(obj.result);
    }

    if ("richText" in obj && Array.isArray(obj.richText)) {
      return (obj.richText as { text?: string }[])
        .map((x) => x.text ?? "")
        .join("");
    }

    if ("formula" in obj) {
      return `[FORMULA: ${String(obj.formula)}]`;
    }
  }

  return String(value);
}

function colorDescription(color: any): string {
  if (!color) {
    return "none";
  }

  return [
    `type=${color.type ?? "none"}`,
    `rgb=${color.argb ?? "none"}`,
    `indexed=${color.indexed ?? "none"}`,
    `theme=${color.theme ?? "none"}`,
    `tint=${color.tint ?? "none"}`,
  ].join(" ");
}

function describeFill(cell: ExcelJS.Cell): string {
  const fill: any = cell.fill;

  if (!fill) {
    return "none";
  }

  return [
    `type=${fill.type ?? "none"}`,
    `pattern=${fill.pattern ?? "none"}`,
    `fg=[${colorDescription(fill.fgColor)}]`,
    `bg=[${colorDescription(fill.bgColor)}]`,
  ].join(" ");
}

async function main() {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(EXCEL_FILE);

  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    throw new Error("No worksheet found.");
  }

  console.log("");
  console.log("==============================================");
  console.log("CONDITIONAL FORMATTING INSPECTION");
  console.log("==============================================");

  console.log(`Worksheet: ${worksheet.name}`);
  console.log(`Rows: ${worksheet.rowCount}`);
  console.log(`Columns: ${worksheet.columnCount}`);

  /*
   * ---------------------------------------------------------
   * 1. Inspect worksheet conditional formatting
   * ---------------------------------------------------------
   */

  const conditionalFormatting =
    (worksheet as any).conditionalFormattings ??
    (worksheet as any).conditionalFormatting ??
    [];

  console.log("");
  console.log(
    `Conditional formatting entries: ${
      Array.isArray(conditionalFormatting)
        ? conditionalFormatting.length
        : "unknown"
    }`
  );

  console.log("");

  if (Array.isArray(conditionalFormatting)) {
    conditionalFormatting.forEach(
      (entry: any, index: number) => {
        console.log(
          "----------------------------------------------"
        );

        console.log(
          `CONDITIONAL FORMATTING #${index + 1}`
        );

        console.log(
          `ref: ${entry.ref ?? "undefined"}`
        );

        console.log(
          `sqref: ${entry.sqref ?? "undefined"}`
        );

        console.log(
          `priority: ${entry.priority ?? "undefined"}`
        );

        console.log(
          `stopIfTrue: ${entry.stopIfTrue ?? "undefined"}`
        );

        const rules = entry.rules ?? [];

        console.log(
          `rules: ${Array.isArray(rules) ? rules.length : "unknown"}`
        );

        if (Array.isArray(rules)) {
          rules.forEach((rule: any, ruleIndex: number) => {
            console.log("");
            console.log(
              `  RULE ${ruleIndex + 1}`
            );

            console.log(
              `  type: ${rule.type ?? "undefined"}`
            );

            console.log(
              `  operator: ${rule.operator ?? "undefined"}`
            );

            console.log(
              `  priority: ${rule.priority ?? "undefined"}`
            );

            console.log(
              `  formula: ${
                Array.isArray(rule.formula)
                  ? JSON.stringify(rule.formula)
                  : String(rule.formula ?? "")
              }`
            );

            console.log(
              `  dxfId: ${rule.dxfId ?? "undefined"}`
            );

            console.log(
              `  style: ${
                rule.style
                  ? JSON.stringify(rule.style)
                  : "undefined"
              }`
            );

            if (rule.style) {
              console.log(
                `  style.fill: ${
                  rule.style.fill
                    ? JSON.stringify(rule.style.fill)
                    : "undefined"
                }`
              );

              console.log(
                `  style.font: ${
                  rule.style.font
                    ? JSON.stringify(rule.style.font)
                    : "undefined"
                }`
              );

              console.log(
                `  style.border: ${
                  rule.style.border
                    ? JSON.stringify(rule.style.border)
                    : "undefined"
                }`
              );
            }
          });
        }
      }
    );
  }

  /*
   * ---------------------------------------------------------
   * 2. Inspect worksheet model directly
   * ---------------------------------------------------------
   *
   * ExcelJS sometimes stores information in the worksheet
   * model that is not exposed through the public API.
   */

  console.log("");
  console.log("==============================================");
  console.log("WORKSHEET MODEL INSPECTION");
  console.log("==============================================");

  const model: any = (worksheet as any).model;

  console.log(
    `model keys: ${
      model
        ? Object.keys(model).join(", ")
        : "undefined"
    }`
  );

  if (model) {
    console.log("");

    for (const key of Object.keys(model)) {
      const value = model[key];

      if (
        key.toLowerCase().includes("conditional") ||
        key.toLowerCase().includes("format") ||
        key.toLowerCase().includes("rule")
      ) {
        console.log(
          `MODEL.${key}:`
        );

        try {
          console.log(
            JSON.stringify(value, null, 2)
          );
        } catch {
          console.log(
            String(value)
          );
        }
      }
    }
  }

  /*
   * ---------------------------------------------------------
   * 3. Inspect a few activities
   * ---------------------------------------------------------
   */

  console.log("");
  console.log("==============================================");
  console.log("SAMPLE GANTT CELLS");
  console.log("==============================================");

  const targetIds = [
    2,
    3,
    5,
    215,
    216,
    218,
    219,
    220,
    221,
    222,
    223,
    224,
  ];

  for (
    let worksheetRow = 1;
    worksheetRow <= worksheet.rowCount;
    worksheetRow++
  ) {
    const row = worksheet.getRow(worksheetRow);

    const sourceId = Number(
      valueToText(row.getCell(1).value).trim()
    );

    if (!targetIds.includes(sourceId)) {
      continue;
    }

    console.log("");
    console.log(
      `ACTIVITY ${sourceId} | ROW ${worksheetRow}`
    );

    console.log(
      `Name: ${valueToText(row.getCell(2).value)}`
    );

    console.log(
      `Start: ${valueToText(row.getCell(8).value)}`
    );

    console.log(
      `Finish: ${valueToText(row.getCell(10).value)}`
    );

    for (let column = 11; column <= 40; column++) {
      const cell = row.getCell(column);

      const value = valueToText(cell.value);

      const formula =
        cell.value &&
        typeof cell.value === "object" &&
        "formula" in (cell.value as any)
          ? (cell.value as any).formula
          : "";

      const fill = describeFill(cell);

      /*
       * Do not use cell.styleId.
       *
       * ExcelJS versions differ here.
       */

      console.log(
        `C${column} | value="${value}" | formula="${formula}" | ${fill}`
      );
    }
  }

  /*
   * ---------------------------------------------------------
   * 4. Search ALL cells for percentage-like values
   * ---------------------------------------------------------
   */

  console.log("");
  console.log("==============================================");
  console.log("SEARCHING ENTIRE WORKBOOK FOR PROGRESS VALUES");
  console.log("==============================================");

  const percentageMatches: {
    row: number;
    column: number;
    value: string;
  }[] = [];

  const progressKeywords = [
    "complete",
    "progress",
    "percent",
    "%",
  ];

  for (
    let rowNumber = 1;
    rowNumber <= worksheet.rowCount;
    rowNumber++
  ) {
    const row = worksheet.getRow(rowNumber);

    for (
      let column = 1;
      column <= worksheet.columnCount;
      column++
    ) {
      const cell = row.getCell(column);

      const value = valueToText(cell.value)
        .trim()
        .toLowerCase();

      if (!value) {
        continue;
      }

      if (
        progressKeywords.some((keyword) =>
          value.includes(keyword)
        )
      ) {
        percentageMatches.push({
          row: rowNumber,
          column,
          value: valueToText(cell.value),
        });
      }
    }
  }

  console.log(
    `Matches found: ${percentageMatches.length}`
  );

  for (
    const match of percentageMatches.slice(0, 100)
  ) {
    console.log(
      `Row ${match.row}, Column ${match.column}: "${match.value}"`
    );
  }

  /*
   * ---------------------------------------------------------
   * 5. Search formulas throughout workbook
   * ---------------------------------------------------------
   */

  console.log("");
  console.log("==============================================");
  console.log("FORMULA SEARCH");
  console.log("==============================================");

  let formulaCount = 0;

  for (
    let rowNumber = 1;
    rowNumber <= worksheet.rowCount;
    rowNumber++
  ) {
    const row = worksheet.getRow(rowNumber);

    for (
      let column = 1;
      column <= worksheet.columnCount;
      column++
    ) {
      const cell = row.getCell(column);

      const value: any = cell.value;

      if (
        value &&
        typeof value === "object" &&
        "formula" in value
      ) {
        formulaCount++;

        if (formulaCount <= 100) {
          console.log(
            `Row ${rowNumber}, Column ${column}: ${value.formula}`
          );
        }
      }
    }
  }

  console.log(
    `Total formulas found: ${formulaCount}`
  );

  console.log("");
  console.log("==============================================");
  console.log("INSPECTION COMPLETE");
  console.log("==============================================");
}

main().catch((error) => {
  console.error("");
  console.error("Inspection failed:");
  console.error(error);
  process.exit(1);
});