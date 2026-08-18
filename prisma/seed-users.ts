import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../backend/src/generated/prisma/client";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

const DEFAULT_USER = {
  name: "Praneeth",
  email: "admin@yula.local",
  password: "change-this-password",
  role: "ADMIN",
};

async function main() {
  const existing = await prisma.user.findUnique({
    where: { email: DEFAULT_USER.email },
  });

  if (existing) {
    console.log(`User ${DEFAULT_USER.email} already exists - skipping.`);
    return;
  }

  const passwordHash = await bcrypt.hash(DEFAULT_USER.password, 10);

  const user = await prisma.user.create({
    data: {
      name: DEFAULT_USER.name,
      email: DEFAULT_USER.email,
      passwordHash,
      role: DEFAULT_USER.role,
    },
  });

  console.log("Created default user:");
  console.log(`  email:    ${user.email}`);
  console.log(`  password: ${DEFAULT_USER.password}`);
  console.log("  (change this password after first login)");
}

main()
  .catch((error) => {
    console.error("Failed to seed default user:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
