import ExcelJS from "exceljs";

const FILE =
  "./data/Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx";

async function main() {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(FILE);

  const worksheet = workbook.worksheets[0];

  console.log("");
  console.log("==============================================");
  console.log("MANUAL PROGRESS TARGETED INSPECTION");
  console.log("==============================================");
  console.log("");

  console.log(`Worksheet: ${worksheet.name}`);
  console.log(`Rows: ${worksheet.rowCount}`);
  console.log(`Columns: ${worksheet.columnCount}`);

  console.log("");
  console.log("Searching for rows containing progress headers...");
  console.log("");

  const matches: {
    row: number;
    columns: number[];
  }[] = [];

  for (
    let rowNumber = 1;
    rowNumber <= worksheet.rowCount;
    rowNumber++
  ) {
    const row = worksheet.getRow(rowNumber);

    const matchingColumns: number[] = [];

    for (
      let columnNumber = 1;
      columnNumber <= worksheet.columnCount;
      columnNumber++
    ) {
      const cell = row.getCell(columnNumber);

      const value = cell.value;

      let text = "";

      if (typeof value === "string") {
        text = value;
      } else if (
        value &&
        typeof value === "object" &&
        "richText" in value
      ) {
        const richText =
          (value as any).richText;

        if (Array.isArray(richText)) {
          text = richText
            .map((x: any) => x.text ?? "")
            .join("");
        }
      }

      if (
        text.toLowerCase().includes("manual progress") ||
        text.toLowerCase().includes("deadline progress")
      ) {
        matchingColumns.push(
          columnNumber
        );
      }
    }

    if (matchingColumns.length > 0) {
      matches.push({
        row: rowNumber,
        columns: matchingColumns,
      });
    }
  }

  console.log(
    `Rows containing progress headers: ${matches.length}`
  );

  console.log("");

  for (const match of matches.slice(0, 20)) {
    console.log(
      `ROW ${match.row} | columns: ${match.columns.join(", ")}`
    );
  }

  console.log("");
  console.log("==============================================");
  console.log("DETAILED PROGRESS SECTIONS");
  console.log("==============================================");
  console.log("");

  /*
   * Inspect the first several progress sections.
   *
   * The workbook appears to repeat a block of schedule
   * information every ~46 rows.
   */

  const targetRows = matches
    .slice(0, 10)
    .map((x) => x.row);

  for (const targetRow of targetRows) {
    console.log("");
    console.log(
      `---------- PROGRESS SECTION AROUND ROW ${targetRow} ----------`
    );

    const startRow =
      Math.max(1, targetRow - 3);

    const endRow =
      Math.min(
        worksheet.rowCount,
        targetRow + 8
      );

    for (
      let rowNumber = startRow;
      rowNumber <= endRow;
      rowNumber++
    ) {
      const row =
        worksheet.getRow(rowNumber);

      const values: string[] = [];

      for (
        let columnNumber = 1;
        columnNumber <=
        worksheet.columnCount;
        columnNumber++
      ) {
        const cell =
          row.getCell(columnNumber);

        const value =
          cell.value;

        let text = "";

        if (
          value === null ||
          value === undefined
        ) {
          text = "";
        } else if (
          typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean"
        ) {
          text = String(value);
        } else if (
          value &&
          typeof value === "object" &&
          "richText" in value
        ) {
          const richText =
            (value as any).richText;

          if (
            Array.isArray(richText)
          ) {
            text = richText
              .map(
                (x: any) =>
                  x.text ?? ""
              )
              .join("");
          }
        } else if (
          value &&
          typeof value === "object" &&
          "result" in value
        ) {
          text = String(
            (value as any).result
          );
        } else {
          text = String(value);
        }

        text =
          text
            .replace(/\s+/g, " ")
            .trim();

        if (text.length > 0) {
          values.push(
            `${columnNumber}=${text}`
          );
        }
      }

      if (values.length > 0) {
        console.log(
          `ROW ${rowNumber}: ${values.join(
            " | "
          )}`
        );
      }
    }
  }

  console.log("");
  console.log("==============================================");
  console.log("SEARCHING FOR NUMERIC PERCENTAGES");
  console.log("==============================================");
  console.log("");

  let percentageMatches = 0;

  for (
    let rowNumber = 1;
    rowNumber <= worksheet.rowCount;
    rowNumber++
  ) {
    const row =
      worksheet.getRow(rowNumber);

    for (
      let columnNumber = 1;
      columnNumber <=
      worksheet.columnCount;
      columnNumber++
    ) {
      const cell =
        row.getCell(columnNumber);

      const value =
        cell.value;

      if (
        typeof value === "number" &&
        value >= 0 &&
        value <= 1
      ) {
        const format =
          cell.numFmt;

        if (
          typeof format === "string" &&
          format.includes("%")
        ) {
          percentageMatches++;

          if (
            percentageMatches <= 100
          ) {
            console.log(
              `ROW ${rowNumber}, COL ${columnNumber} | value=${value} | format=${format}`
            );
          }
        }
      }
    }
  }

  console.log("");

  console.log(
    `Percentage-formatted numeric cells found: ${percentageMatches}`
  );

  console.log("");
  console.log("==============================================");
  console.log("INSPECTION COMPLETE");
  console.log("==============================================");
  console.log("");
}

main().catch((error) => {
  console.error("");
  console.error(
    "INSPECTION FAILED"
  );
  console.error("");
  console.error(error);
  process.exit(1);
});