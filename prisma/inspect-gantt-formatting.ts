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
  console.log("WORKBOOK VISUAL DATA INSPECTION");
  console.log("==============================================");

  console.log("");
  console.log(`Worksheet: ${worksheet.name}`);
  console.log(`Rows: ${worksheet.rowCount}`);
  console.log(`Columns: ${worksheet.columnCount}`);

  /*
   * ---------------------------------------------------------
   * MEDIA
   * ---------------------------------------------------------
   */

  const media = (workbook as any).media;

  console.log("");
  console.log("----------------------------------------------");
  console.log("EMBEDDED MEDIA");
  console.log("----------------------------------------------");

  if (!Array.isArray(media)) {
    console.log("No media array exposed.");
  } else {
    console.log(
      `Total embedded media objects: ${media.length}`
    );

    const imageTypes: Record<string, number> = {};

    for (const item of media) {
      const type =
        String(item.type ?? "unknown");

      imageTypes[type] =
        (imageTypes[type] ?? 0) + 1;
    }

    console.log("");
    console.log("Media types:");

    for (const [type, count] of Object.entries(
      imageTypes
    )) {
      console.log(
        `  ${type}: ${count}`
      );
    }

    console.log("");
    console.log(
      "First 20 media objects:"
    );

    for (
      let i = 0;
      i < Math.min(20, media.length);
      i++
    ) {
      const item = media[i];

      console.log("");
      console.log(
        `Media ${i + 1}:`
      );

      console.log(
        `  type: ${item.type ?? "unknown"}`
      );

      console.log(
        `  name: ${item.name ?? "unknown"}`
      );

      if (
        item.extension !==
        undefined
      ) {
        console.log(
          `  extension: ${item.extension}`
        );
      }

      /*
       * NEVER print item.buffer.
       */

      if (
        item.buffer &&
        Buffer.isBuffer(item.buffer)
      ) {
        console.log(
          `  buffer size: ${item.buffer.length} bytes`
        );

        /*
         * PNG dimensions
         */

        if (
          item.extension === "png" &&
          item.buffer.length >= 24
        ) {
          const width =
            item.buffer.readUInt32BE(16);

          const height =
            item.buffer.readUInt32BE(20);

          console.log(
            `  dimensions: ${width} x ${height}`
          );
        }
      }
    }
  }

  /*
   * ---------------------------------------------------------
   * DRAWINGS
   * ---------------------------------------------------------
   */

  console.log("");
  console.log("----------------------------------------------");
  console.log("WORKSHEET DRAWINGS");
  console.log("----------------------------------------------");

  const drawings =
    (worksheet as any)._drawing;

  if (drawings) {
    console.log(
      "Worksheet drawing object detected."
    );

    console.log(
      `Drawing type: ${
        drawings.constructor?.name ??
        "unknown"
      }`
    );

    if (
      Array.isArray(
        drawings.anchors
      )
    ) {
      console.log(
        `Drawing anchors: ${drawings.anchors.length}`
      );

      for (
        let i = 0;
        i <
          Math.min(
            20,
            drawings.anchors.length
          );
        i++
      ) {
        const anchor =
          drawings.anchors[i];

        console.log("");
        console.log(
          `Anchor ${i + 1}:`
        );

        console.log(
          `  from: ${JSON.stringify(
            anchor.from
          )}`
        );

        console.log(
          `  to: ${JSON.stringify(
            anchor.to
          )}`
        );

        if (anchor.image) {
          console.log(
            "  contains image: yes"
          );
        }
      }
    }
  } else {
    console.log(
      "No worksheet drawing object exposed."
    );
  }

  /*
   * ---------------------------------------------------------
   * CELL STYLING SAMPLE
   * ---------------------------------------------------------
   */

  console.log("");
  console.log("----------------------------------------------");
  console.log("GANTT CELL STYLE SAMPLE");
  console.log("----------------------------------------------");

  const sampleRows = [
    3,
    5,
    6,
    7,
    9,
    10,
    11,
    244,
    245,
  ];

  for (const rowNumber of sampleRows) {
    const row =
      worksheet.getRow(
        rowNumber
      );

    console.log("");
    console.log(
      `Row ${rowNumber} | ID=${row.getCell(1).value}`
    );

    let styled = 0;

    for (
      let column = 11;
      column <= 40;
      column++
    ) {
      const cell =
        row.getCell(
          column
        );

      const fill =
        cell.fill;

      /*
       * ExcelJS typings define fill.type as:
       *
       *   "pattern" | "gradient"
       *
       * There is no "none" type.
       *
       * A pattern fill can itself have:
       *
       *   pattern: "none"
       *
       * Therefore we inspect both fields.
       */

      const fillType =
        fill?.type;

      const pattern =
        fillType === "pattern"
          ? fill.pattern
          : undefined;

      const hasFill =
        fillType === "gradient" ||
        (
          fillType === "pattern" &&
          pattern !== "none"
        );

      const hasBorder =
        !!(
          cell.border &&
          (
            cell.border.left?.style ||
            cell.border.right?.style ||
            cell.border.top?.style ||
            cell.border.bottom?.style
          )
        );

      if (
        hasFill ||
        hasBorder
      ) {
        styled++;

        console.log(
          `  Column ${column}: fill=${fillType ?? "none"} pattern=${pattern ?? "none"} border=${hasBorder ? "yes" : "no"}`
        );
      }
    }

    console.log(
      `  Styled Gantt cells: ${styled}`
    );
  }

  console.log("");
  console.log("==============================================");
  console.log("INSPECTION COMPLETE");
  console.log("==============================================");
}

main().catch(
  (error) => {
    console.error("");
    console.error(
      "Inspection failed:"
    );
    console.error(error);
    process.exit(1);
  }
);