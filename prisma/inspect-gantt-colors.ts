import ExcelJS from "exceljs";

async function main() {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(
    "./data/Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
  );

  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    throw new Error("Worksheet not found.");
  }

  console.log("");
  console.log("==============================================");
  console.log("GANTT CELL COLOR INSPECTION");
  console.log("==============================================");

  const rows = [
    3,
    5,
    6,
    7,
    9,
    10,
    11,
    244,
    245,
    246,
    247,
    248,
    249,
  ];

  for (const rowNumber of rows) {
    const row = worksheet.getRow(rowNumber);

    console.log("");
    console.log(
      `ROW ${rowNumber} | ID=${row.getCell(1).value} | NAME=${getText(
        row.getCell(2).value
      )}`
    );

    for (let column = 11; column <= 40; column++) {
      const cell = row.getCell(column);

      const fill = cell.fill as any;

      const fg = fill?.fgColor ?? {};
      const bg = fill?.bgColor ?? {};

      const hasFill =
        fill &&
        fill.type &&
        fill.type !== "none";

      if (!hasFill) {
        continue;
      }

      console.log(
        [
          `C${column}`,
          `type=${fill.type}`,
          `pattern=${fill.pattern ?? ""}`,
          `fg.type=${fg.type ?? ""}`,
          `fg.rgb=${fg.rgb ?? ""}`,
          `fg.argb=${fg.argb ?? ""}`,
          `fg.indexed=${fg.indexed ?? ""}`,
          `fg.theme=${fg.theme ?? ""}`,
          `bg.type=${bg.type ?? ""}`,
          `bg.rgb=${bg.rgb ?? ""}`,
          `bg.argb=${bg.argb ?? ""}`,
          `bg.indexed=${bg.indexed ?? ""}`,
          `bg.theme=${bg.theme ?? ""}`,
        ].join(" | ")
      );
    }
  }

  console.log("");
  console.log("==============================================");
  console.log("INSPECTION COMPLETE");
  console.log("==============================================");
}

function getText(value: any): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (
    typeof value === "object" &&
    Array.isArray(value.richText)
  ) {
    return value.richText
      .map((part: any) => part.text ?? "")
      .join("");
  }

  return String(value);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});