import ExcelJS from "exceljs";

async function main() {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(
    "./data/Yula Globus Neo - L4- Construction Schedule - Baseline.xlsx"
  );

  console.log("");
  console.log("==============================================");
  console.log("EXCEL WORKSHEET INSPECTION");
  console.log("==============================================");

  for (const worksheet of workbook.worksheets) {
    console.log("");
    console.log(`Worksheet: ${worksheet.name}`);
    console.log(`Rows:      ${worksheet.rowCount}`);
    console.log(`Columns:   ${worksheet.columnCount}`);
    console.log(`State:     ${worksheet.state}`);
  }

  console.log("");
  console.log("==============================================");
  console.log(
    `Total worksheets: ${workbook.worksheets.length}`
  );
  console.log("==============================================");
}

main()
  .catch((error) => {
    console.error("");
    console.error("Inspection failed:");
    console.error(error);
    process.exit(1);
  });