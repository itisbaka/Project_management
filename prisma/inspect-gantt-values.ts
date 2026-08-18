import ExcelJS from "exceljs";

async function main() {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(
    "./data/Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
  );

  const worksheet = workbook.worksheets[0];

  console.log("");
  console.log("==============================================");
  console.log("GANTT NUMERIC VALUE INSPECTION");
  console.log("==============================================");

  console.log(`Worksheet: ${worksheet.name}`);
  console.log(`Rows: ${worksheet.rowCount}`);
  console.log(`Columns: ${worksheet.columnCount}`);

  /*
   * ---------------------------------------------------------
   * Inspect rows around known Progress headers
   * ---------------------------------------------------------
   */

  const interestingRows = [
    277,
    278,
    279,
    280,
    281,
    282,
    283,
    284,
    285,
    286,
    287,
    288,
    289,
    290,
    291,
    292,
    293,
    294,
    295,
  ];

  for (const rowNumber of interestingRows) {
    const row = worksheet.getRow(rowNumber);

    console.log("");
    console.log(`ROW ${rowNumber}`);
    console.log("----------------------------------------------");

    for (
      let columnNumber = 1;
      columnNumber <= worksheet.columnCount;
      columnNumber++
    ) {
      const cell = row.getCell(columnNumber);

      const value = cell.value;

      if (
        value !== null &&
        value !== undefined &&
        value !== ""
      ) {
        let printable = value;

        if (
          typeof value === "object"
        ) {
          try {
            printable = JSON.stringify(
              value
            );
          } catch {
            printable = String(value);
          }
        }

        console.log(
          `Column ${columnNumber}: ${printable}`
        );
      }
    }
  }

  /*
   * ---------------------------------------------------------
   * Search Gantt columns for numeric values
   * ---------------------------------------------------------
   *
   * Columns 11-40 are the schedule/Gantt area.
   *
   * We look for:
   *   - numbers
   *   - percentages
   *   - strings containing %
   *   - numeric-looking strings
   */

  console.log("");
  console.log("==============================================");
  console.log("NUMERIC GANTT VALUES");
  console.log("==============================================");

  let numericCount = 0;

  for (
    let rowNumber = 1;
    rowNumber <= worksheet.rowCount;
    rowNumber++
  ) {
    const row =
      worksheet.getRow(rowNumber);

    for (
      let columnNumber = 11;
      columnNumber <= 40;
      columnNumber++
    ) {
      const cell =
        row.getCell(columnNumber);

      const value =
        cell.value;

      if (
        typeof value === "number"
      ) {
        numericCount++;

        if (numericCount <= 300) {
          console.log(
            `Row ${rowNumber}, Column ${columnNumber}: ${value}`
          );
        }
      }

      if (
        typeof value === "string" &&
        value.trim() !== ""
      ) {
        const text =
          value.trim();

        if (
          text.includes("%") ||
          /^\d+(\.\d+)?$/.test(text)
        ) {
          numericCount++;

          if (numericCount <= 300) {
            console.log(
              `Row ${rowNumber}, Column ${columnNumber}: "${text}"`
            );
          }
        }
      }
    }
  }

  console.log("");
  console.log(
    `Total numeric/percentage-like Gantt cells: ${numericCount}`
  );

  /*
   * ---------------------------------------------------------
   * Inspect Excel row styles
   * ---------------------------------------------------------
   */

  console.log("");
  console.log("==============================================");
  console.log("GANTT CELL STYLE INSPECTION");
  console.log("==============================================");

  const sampleRows = [
    244,
    245,
    246,
    247,
    248,
    249,
    250,
    251,
    252,
    253,
  ];

  for (const rowNumber of sampleRows) {
    console.log("");
    console.log(
      `ROW ${rowNumber}`
    );

    for (
      let columnNumber = 11;
      columnNumber <= 40;
      columnNumber++
    ) {
      const cell =
        worksheet
          .getRow(rowNumber)
          .getCell(columnNumber);

      const fill =
        cell.fill;

      const font =
        cell.font;

      const border =
        cell.border;

      const hasFill =
        fill &&
        fill.type === "pattern" &&
        fill.pattern !== "none";

      const hasFont =
        !!font &&
        (
          !!font.color ||
          !!font.bold
        );

      const hasBorder =
        !!border &&
        (
          !!border.left?.style ||
          !!border.right?.style ||
          !!border.top?.style ||
          !!border.bottom?.style
        );

      if (
        hasFill ||
        hasFont ||
        hasBorder
      ) {
        console.log(
          `Column ${columnNumber}:`,
          JSON.stringify({
            fill,
            font,
            border,
          })
        );
      }
    }
  }

  console.log("");
  console.log("==============================================");
  console.log("INSPECTION COMPLETE");
  console.log("==============================================");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});