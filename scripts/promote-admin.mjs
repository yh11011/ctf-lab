import { PrismaClient } from "@prisma/client";

const username = process.argv[2];
if (!username) {
  console.error("usage: node --env-file=.env scripts/promote-admin.mjs <username>");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const existing = await prisma.user.findUnique({
    where: { username },
    select: { username: true }
  });
  if (!existing) {
    console.error(`user not found: ${username}`);
    process.exit(1);
  }

  const user = await prisma.user.update({
    where: { username },
    data: { role: "admin" },
    select: { username: true, role: true }
  });
  console.log(`${user.username} is now ${user.role}`);
} finally {
  await prisma.$disconnect();
}
