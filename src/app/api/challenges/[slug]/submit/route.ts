import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getChallenge } from "@/lib/content";
import { prisma } from "@/lib/db";
import { verifyFlag } from "@/lib/security";

const schema = z.object({
  flag: z.string().min(1).max(200)
});

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const challenge = getChallenge(slug);
  if (!challenge) return new NextResponse("題目不存在", { status: 404 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse("Flag 格式不正確", { status: 400 });

  const instances = await prisma.labInstance.findMany({
    where: { userId: user.id, slug },
    orderBy: { createdAt: "desc" },
    take: 5
  });
  const correct = instances.some((instance) => verifyFlag(parsed.data.flag, instance.flagHash));
  await prisma.challengeAttempt.create({
    data: { userId: user.id, slug, correct }
  });

  if (!correct) return new NextResponse("還不對，回去檢查線索與 payload。", { status: 400 });

  await prisma.lessonProgress.upsert({
    where: { userId_lessonSlug: { userId: user.id, lessonSlug: challenge.lessonSlug } },
    update: { completedAt: new Date() },
    create: { userId: user.id, lessonSlug: challenge.lessonSlug, completedAt: new Date() }
  });
  return new NextResponse("正確，已記錄完成。");
}
