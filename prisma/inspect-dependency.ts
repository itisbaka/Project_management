import "dotenv/config";
import { prisma } from "../lib/prisma";

async function main() {
  console.log("");
  console.log("==============================================");
  console.log("DEPENDENCY DATABASE INSPECTION");
  console.log("==============================================");
  console.log("");

  const names = [
    "PCC Start Date",
    "PCC",
    "Reinforcement",
    "Shuttering",
    "Concrete Pour (Placement & Compaction)",
    "Curing",
  ];

  const activities = await prisma.activity.findMany({
    where: {
      name: {
        in: names,
      },
    },
    orderBy: {
      rowNumber: "asc",
    },
    include: {
      predecessors: {
        include: {
          predecessor: true,
        },
      },
      successors: {
        include: {
          successor: true,
        },
      },
    },
  });

  console.log(`Activities found: ${activities.length}`);
  console.log("");

  for (const activity of activities) {
    console.log("----------------------------------------------");

    console.log(
      `Activity: ${activity.name}`
    );

    console.log(
      `Database ID: ${activity.id}`
    );

    console.log(
      `Activity ID: ${activity.activityId ?? "null"}`
    );

    console.log(
      `Row Number: ${activity.rowNumber}`
    );

    console.log("");

    console.log(
      `PREDECESSORS: ${activity.predecessors.length}`
    );

    if (activity.predecessors.length === 0) {
      console.log("  None");
    } else {
      for (const dependency of activity.predecessors) {
        console.log(
          `  ${dependency.predecessor.rowNumber} - ` +
          `${dependency.predecessor.name} ` +
          `[${dependency.dependencyType}, ${dependency.lagDays}d]`
        );
      }
    }

    console.log("");

    console.log(
      `SUCCESSORS: ${activity.successors.length}`
    );

    if (activity.successors.length === 0) {
      console.log("  None");
    } else {
      for (const dependency of activity.successors) {
        console.log(
          `  ${dependency.successor.rowNumber} - ` +
          `${dependency.successor.name} ` +
          `[${dependency.dependencyType}, ${dependency.lagDays}d]`
        );
      }
    }

    console.log("");
  }
}

main()
  .catch((error) => {
    console.error("");
    console.error("Inspection failed:");
    console.error(error);
    console.error("");
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });