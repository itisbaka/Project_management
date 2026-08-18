import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../backend/src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  const scheduleId =
    "b09d03ef-501b-4027-b48a-6344f848f2e6";

  console.log("");
  console.log("==============================================");
  console.log("DATABASE ACTIVITY CHECK");
  console.log("==============================================");
  console.log("");

  const activities =
    await prisma.activity.findMany({
      where: {
        scheduleId,
      },

      orderBy: {
        rowNumber: "asc",
      },

      take: 30,

      select: {
        id: true,
        rowNumber: true,
        activityId: true,
        name: true,
        activityType: true,
        parentId: true,
        startDate: true,
        finishDate: true,
        percentComplete: true,
        durationDays: true,
      },
    });

  console.log(
    `First ${activities.length} activities:`
  );

  console.log("");

  for (const activity of activities) {
    console.log(
      [
        `ROW=${activity.rowNumber}`,
        `ACTIVITY_ID=${activity.activityId ?? "-"}`,
        `TYPE=${activity.activityType}`,
        `START=${
          activity.startDate
            ? activity.startDate.toISOString()
            : "-"
        }`,
        `FINISH=${
          activity.finishDate
            ? activity.finishDate.toISOString()
            : "-"
        }`,
        `PROGRESS=${activity.percentComplete}%`,
        `PARENT=${activity.parentId ?? "ROOT"}`,
        `NAME=${activity.name}`,
      ].join(" | ")
    );
  }

  console.log("");
  console.log("==============================================");
  console.log("DATABASE PROGRESS SUMMARY");
  console.log("==============================================");
  console.log("");

  const total =
    await prisma.activity.count({
      where: {
        scheduleId,
      },
    });

  const nonZero =
    await prisma.activity.count({
      where: {
        scheduleId,
        percentComplete: {
          gt: 0,
        },
      },
    });

  const complete =
    await prisma.activity.count({
      where: {
        scheduleId,
        percentComplete: 100,
      },
    });

  const result =
    await prisma.activity.aggregate({
      where: {
        scheduleId,
      },

      _avg: {
        percentComplete: true,
      },

      _max: {
        percentComplete: true,
      },

      _min: {
        percentComplete: true,
      },
    });

  console.log(
    `Total activities:       ${total}`
  );

  console.log(
    `Progress > 0%:          ${nonZero}`
  );

  console.log(
    `Progress = 100%:        ${complete}`
  );

  console.log(
    `Average progress:       ${(
      result._avg.percentComplete ?? 0
    ).toFixed(2)}%`
  );

  console.log(
    `Minimum progress:       ${result._min.percentComplete ?? 0}%`
  );

  console.log(
    `Maximum progress:       ${result._max.percentComplete ?? 0}%`
  );

  console.log("");

  console.log("==============================================");
  console.log("ACTIVITIES WITH PROGRESS");
  console.log("==============================================");
  console.log("");

  const progressActivities =
    await prisma.activity.findMany({
      where: {
        scheduleId,

        percentComplete: {
          gt: 0,
        },
      },

      orderBy: {
        rowNumber: "asc",
      },

      take: 50,

      select: {
        rowNumber: true,
        activityId: true,
        name: true,
        activityType: true,
        percentComplete: true,
        startDate: true,
        finishDate: true,
      },
    });

  console.log(
    `Found ${progressActivities.length} activities with progress > 0.`
  );

  console.log("");

  for (const activity of progressActivities) {
    console.log(
      [
        `ROW=${activity.rowNumber}`,
        `ID=${activity.activityId ?? "-"}`,
        `TYPE=${activity.activityType}`,
        `PROGRESS=${activity.percentComplete}%`,
        `START=${
          activity.startDate
            ? activity.startDate.toISOString()
            : "-"
        }`,
        `FINISH=${
          activity.finishDate
            ? activity.finishDate.toISOString()
            : "-"
        }`,
        `NAME=${activity.name}`,
      ].join(" | ")
    );
  }

  console.log("");

  console.log("==============================================");
  console.log("CHECK COMPLETE");
  console.log("==============================================");
  console.log("");
}

main()
  .catch((error) => {
    console.error("");
    console.error("CHECK FAILED");
    console.error("");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });