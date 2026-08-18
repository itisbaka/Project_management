import ExcelJS from "exceljs";
import path from "path";

const filePath = path.join(
  process.cwd(),
  "data",
  "Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
);

async function main() {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(filePath);

  const worksheet =
    workbook.worksheets[0];

  console.log(
    `Worksheet: ${worksheet.name}`
  );

  console.log(
    `Rows: ${worksheet.rowCount}`
  );

  console.log("");
  console.log(
    "FIRST 50 ACTIVITY ROWS"
  );
  console.log(
    "=============================================="
  );

  let count = 0;

  worksheet.eachRow(
    {
      includeEmpty: false,
    },
    (row, rowNumber) => {
      if (count >= 50) {
        return;
      }

      const id =
        row.getCell(1).value;

      const name =
        row.getCell(2).value;

      if (
        typeof id !== "number" ||
        !name
      ) {
        return;
      }

      const cell =
        row.getCell(2);

      const alignment =
        cell.alignment;

      const indent =
        alignment?.indent ?? 0;

      console.log(
        `${String(id).padStart(5)} | ` +
        `indent=${String(indent).padStart(2)} | ` +
        `${String(name)}`
      );

      count++;
    }
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});