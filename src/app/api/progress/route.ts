import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await requireUser();
  const solved = await prisma.challengeAttempt.findMany({
    where: { userId: user.id, correct: true },
    distinct: ["slug"]
  });
  const labs = await prisma.labInstance.findMany({
    where: { userId: user.id, stoppedAt: null, expiresAt: { gt: new Date() } }
  });
  return NextResponse.json({ solved: solved.map((item) => item.slug), labs });
}
