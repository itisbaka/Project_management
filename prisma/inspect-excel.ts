import "dotenv/config";
import path from "path";
import ExcelJS from "exceljs";

const EXCEL_FILE = path.join(
  process.cwd(),
  "data",
  "Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
);

/*
 * Convert ExcelJS values into something easy to inspect.
 *
 * Important:
 * We intentionally use `unknown` here because ExcelJS cells can
 * contain strings, numbers, dates, formulas, rich text objects, etc.
 */
function normalizeCellValue(
  input: unknown
): unknown {
  let value = input;

  /*
   * Formula result
   */
  if (
    typeof value === "object" &&
    value !== null &&
    "result" in value
  ) {
    const formulaValue =
      value as {
        result?: unknown;
      };

    value = formulaValue.result;
  }

  /*
   * Rich text
   */
  if (
    typeof value === "object" &&
    value !== null &&
    "richText" in value
  ) {
    const richTextValue =
      value as {
        richText?: Array<{
          text?: string;
        }>;
      };

    const rich =
      richTextValue.richText;

    if (Array.isArray(rich)) {
      value = rich
        .map(
          (item) =>
            item.text ?? ""
        )
        .join("");
    }
  }

  return value;
}

async function main() {
  const workbook =
    new ExcelJS.Workbook();

  await workbook.xlsx.readFile(
    EXCEL_FILE
  );

  const worksheet =
    workbook.worksheets[0];

  if (!worksheet) {
    throw new Error(
      "No worksheet found"
    );
  }

  console.log("");
  console.log(
    "=============================================="
  );
  console.log(
    "EXCEL STRUCTURE INSPECTION"
  );
  console.log(
    "=============================================="
  );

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
   * PRINT FIRST 15 ROWS
   * ---------------------------------------------------------
   */

  for (
    let rowNumber = 1;
    rowNumber <= 15;
    rowNumber++
  ) {
    const row =
      worksheet.getRow(
        rowNumber
      );

    console.log("");
    console.log(
      `ROW ${rowNumber}`
    );

    for (
      let column = 1;
      column <=
      worksheet.columnCount;
      column++
    ) {
      const cell =
        row.getCell(
          column
        );

      const value =
        normalizeCellValue(
          cell.value
        );

      if (
        value !== null &&
        value !== undefined &&
        String(value).trim()
      ) {
        console.log(
          `  Column ${column}: ${String(
            value
          )}`
        );
      }
    }
  }

  /*
   * ---------------------------------------------------------
   * LOOK FOR CELLS CONTAINING "COMPLETE",
   * "PROGRESS" OR "%"
   * ---------------------------------------------------------
   */

  console.log("");
  console.log(
    "=============================================="
  );
  console.log(
    "CELLS CONTAINING 'COMPLETE', 'PROGRESS' OR '%'"
  );
  console.log(
    "=============================================="
  );

  let matches = 0;

  for (
    let rowNumber = 1;
    rowNumber <=
    Math.min(
      worksheet.rowCount,
      100
    );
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
      const cell =
        row.getCell(
          column
        );

      const value =
        normalizeCellValue(
          cell.value
        );

      const text =
        String(
          value ?? ""
        ).trim();

      const lower =
        text.toLowerCase();

      if (
        lower.includes(
          "complete"
        ) ||
        lower.includes(
          "progress"
        ) ||
        lower === "%"
      ) {
        console.log(
          `Row ${rowNumber}, Column ${column}: "${text}"`
        );

        matches++;
      }
    }
  }

  /*
   * ---------------------------------------------------------
   * INSPECT ROW 215
   * ---------------------------------------------------------
   *
   * This is useful because activity ID 215
   * exists in the imported schedule.
   */

  console.log("");
  console.log(
    "=============================================="
  );
  console.log(
    "ACTIVITY ROW INSPECTION"
  );
  console.log(
    "=============================================="
  );

  let found215 = false;

  for (
    let rowNumber = 1;
    rowNumber <=
    worksheet.rowCount;
    rowNumber++
  ) {
    const row =
      worksheet.getRow(
        rowNumber
      );

    const id =
      Number(
        String(
          normalizeCellValue(
            row.getCell(
              1
            ).value
          ) ?? ""
        ).trim()
      );

    if (
      id === 215
    ) {
      console.log(
        `Found Excel activity ID 215 at worksheet row ${rowNumber}`
      );

      for (
        let column = 1;
        column <=
        worksheet.columnCount;
        column++
      ) {
        const cell =
          row.getCell(
            column
          );

        const value =
          normalizeCellValue(
            cell.value
          );

        console.log(
          `  Column ${column}: value=${JSON.stringify(
            value
          )} | numberFormat=${JSON.stringify(
            cell.numFmt
          )}`
        );
      }

      found215 = true;

      break;
    }
  }

  if (!found215) {
    console.log(
      "Activity ID 215 was not found."
    );
  }

  console.log("");
  console.log(
    `Header/content matches found: ${matches}`
  );

  console.log("");
}

main().catch(
  (error) => {
    console.error(
      error
    );

    process.exit(1);
  }
);