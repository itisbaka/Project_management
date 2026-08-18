import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../backend/src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set.");
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  console.log("");
  console.log("==============================================");
  console.log("CURRENT DATABASE CHECK");
  console.log("==============================================");
  console.log("");

  const total = await prisma.activity.count();

  const withProgress = await prisma.activity.count({
    where: {
      percentComplete: {
        gt: 0,
      },
    },
  });

  const completed = await prisma.activity.count({
    where: {
      percentComplete: 100,
    },
  });

  const dependencyCount =
    await prisma.activityDependency.count();

  console.log(`Total activities:        ${total}`);
  console.log(`Activities > 0%:         ${withProgress}`);
  console.log(`Activities = 100%:       ${completed}`);
  console.log(`Activity dependencies:   ${dependencyCount}`);
  console.log("");

  const sample = await prisma.activity.findMany({
    orderBy: {
      rowNumber: "asc",
    },
    take: 20,
    select: {
      id: true,
      rowNumber: true,
      name: true,
      percentComplete: true,
    },
  });

  console.log("First 20 activities:");
  console.log("");

  for (const activity of sample) {
    console.log(
      `${activity.rowNumber} | ${activity.percentComplete}% | ${activity.name}`
    );
  }

  console.log("");
}

main()
  .catch((error) => {
    console.error("");
    console.error("Database check failed:");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });