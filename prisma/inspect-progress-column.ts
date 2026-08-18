import ExcelJS from "exceljs";
import path from "path";

const EXCEL_FILE = path.join(
  process.cwd(),
  "data",
  "Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
);

function text(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "result" in value
  ) {
    return String(
      (value as { result?: unknown }).result ?? ""
    );
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "richText" in value
  ) {
    return (
      value as {
        richText?: { text?: string }[];
      }
    ).richText
      ?.map((x) => x.text ?? "")
      .join("") ?? "";
  }

  return String(value);
}

async function main() {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(
    EXCEL_FILE
  );

  for (const ws of workbook.worksheets) {
    console.log("\n======================================");
    console.log(`SHEET: ${ws.name}`);
    console.log("======================================");

    console.log(
      `Rows: ${ws.rowCount}`
    );

    console.log(
      `Columns: ${ws.columnCount}`
    );

    /*
     * Print every populated cell in rows 1 and 2.
     * This tells us the complete column structure.
     */

    console.log("\nHEADERS:\n");

    for (
      let col = 1;
      col <= ws.columnCount;
      col++
    ) {
      const r1 = ws
        .getRow(1)
        .getCell(col);

      const r2 = ws
        .getRow(2)
        .getCell(col);

      const v1 = text(r1.value);
      const v2 = text(r2.value);

      if (v1 || v2) {
        console.log(
          `${r1.address
            .replace(/[0-9]/g, "")}: ` +
          `row1=${JSON.stringify(v1)} ` +
          `| row2=${JSON.stringify(v2)}`
        );
      }
    }

    /*
     * Inspect the first real task row across
     * EVERY column.
     */

    console.log(
      "\nFIRST TASK ROW (ROW 3):\n"
    );

    const row3 = ws.getRow(3);

    for (
      let col = 1;
      col <= ws.columnCount;
      col++
    ) {
      const cell =
        row3.getCell(col);

      const value =
        text(cell.value);

      if (value !== "") {
        console.log(
          `${cell.address}: ` +
          `${JSON.stringify(value)}`
        );
      }
    }

    /*
     * Inspect a few normal activities.
     */

    console.log(
      "\nACTIVITY ROWS 5-15:\n"
    );

    for (
      let rowNumber = 5;
      rowNumber <= 15;
      rowNumber++
    ) {
      const row =
        ws.getRow(rowNumber);

      console.log(
        `\nROW ${rowNumber}:`
      );

      for (
        let col = 1;
        col <= ws.columnCount;
        col++
      ) {
        const cell =
          row.getCell(col);

        const value =
          text(cell.value);

        if (value !== "") {
          console.log(
            `  ${cell.address}: ` +
            `${JSON.stringify(value)}`
          );
        }
      }
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});